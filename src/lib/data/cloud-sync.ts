import {canRefresh} from "../account-checks";
import { useSyncExternalStore } from "react";
import { backend } from "./backend";
import type { Json } from "@/integrations/supabase/types";
import {
  resetAllStores,
  setAllStoresScope,
  type PersistentStore,
} from "../store";
import {
  allQuestionHistoryStore as questionHistoryStore,
  allActivityStore as activityStore,
  allChatStore as chatStore,
  allChatSessionsStore as chatSessionsStore,
  allRevisionCardsStore as revisionCardsStore,
  allCustomQuizAttemptsStore as customQuizAttemptsStore,
  allExamsStore as examsStore,
  allMissionDaysStore as missionDaysStore,
  allQuizAttemptsStore as quizAttemptsStore,
  settingsStore,
  allTasksStore as tasksStore,
} from "./stores";

// Keeps the browser stores in step with the signed-in student's rows in `student_data`.
// Signed out: data stays in this browser only. Signed in: the account copy wins on load,
// and every later change is saved to the account shortly after it happens.

const SYNCED: Record<string, PersistentStore<unknown>> = {
  "question-history": questionHistoryStore,
  tasks: tasksStore,
  exams: examsStore,
  "quiz-attempts": quizAttemptsStore,
  "custom-quiz-attempts": customQuizAttemptsStore,
  settings: settingsStore,
  activity: activityStore,
  "mission-days": missionDaysStore,
  "companion-chat": chatStore,
  "companion-chats": chatSessionsStore,
  "revision-cards": revisionCardsStore,
} as Record<string, PersistentStore<unknown>>;

const SAVE_DELAY_MS = 800;
const RETRY_DELAYS_MS = [1000, 2000, 4000] as const;

export type SyncState = "guest" | "loading" | "saving" | "saved" | "error";
interface SyncStatus {
  state: SyncState;
  email: string | null;
  /** Name from the sign-in account (e.g. Google profile), if any. */
  name: string | null;
}

interface SaveJob {
  uid: string;
  key: string;
  data: Json;
  attempt: number;
  revision: number;
  generation: number;
}

let status: SyncStatus = { state: "guest", email: null, name: null };
const listeners = new Set<() => void>();
const setStatus = (next: Partial<SyncStatus>) => {
  status = { ...status, ...next };
  listeners.forEach((listener) => listener());
};

let userId: string | null = null;
let generation = 0;
let applyingRemote = false;
let unsubscribers: (() => void)[] = [];
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const scheduledJobs = new Map<string, SaveJob>();
const revisions = new Map<string, number>();
const inFlight = new Map<string, symbol>();
const failed = new Map<string, SaveJob>();
let loadBlocked = false;
export function accountLoadBlocked() { return loadBlocked; }
export function accountGeneration() { return generation; }
export function retryFailedSaves() {
  if (!failed.size) return false;
  for (const job of failed.values()) {
    if (isCurrent(job)) schedule({ ...job, attempt: 0 }, 0);
  }
  return true;
}
const busy = () => [...inFlight.keys()].some(id => id.startsWith(userId + ":")) || timers.size > 0;

const jobId = (uid: string, key: string) => `${uid}:${key}`;

function valueFor(key: string): Json {
  const store = SYNCED[key];
  if (!store) return null;
  // Respect the "Keep chat history" privacy setting.
  if ((key === "companion-chat" || key === "companion-chats") && !settingsStore.get().saveChatHistory) return [];
  return store.get() as Json;
}

function schedule(job: SaveJob, delay: number) {
  const id = jobId(job.uid, job.key);
  clearTimeout(timers.get(id));
  scheduledJobs.set(id, job);
  timers.set(
    id,
    setTimeout(() => {
      timers.delete(id);
      scheduledJobs.delete(id);
      void save(job);
    }, delay),
  );
}

function isCurrent(job: SaveJob) {
  return (
    job.uid === userId &&
    job.generation === generation &&
    revisions.get(jobId(job.uid, job.key)) === job.revision
  );
}

async function save(job: SaveJob) {
  if (!isCurrent(job)) return;
  const id = jobId(job.uid, job.key);
  // Serialize writes for one account/key so an older response cannot overwrite a newer one.
  if (inFlight.has(id)) {
    schedule(job, SAVE_DELAY_MS);
    return;
  }
  const db = backend();
  if (!db) return;

  const token = Symbol(id);
  inFlight.set(id, token);
  failed.delete(id);
  setStatus({ state: "saving" });
  let error: { message: string } | null = null;
  try {
    const result = await db
      .from("student_data")
      .upsert(
        { user_id: job.uid, key: job.key, data: job.data,
          ...(job.key === "companion-chat" ? { updated_at: new Date().toISOString() } : {}) },
        { onConflict: "user_id,key" },
      );
    error = result.error;
  } catch (caught) {
    error = { message: caught instanceof Error ? caught.message : "Network request failed" };
  } finally {
    if (inFlight.get(id) === token) inFlight.delete(id);
  }

  // The request was explicitly addressed to job.uid. Never retarget it to a newer login.
  if (!isCurrent(job)) return;
  if (error) {
    console.error("[sync] save failed", job.key, error.message);
    const delay = RETRY_DELAYS_MS[job.attempt];
    if (delay !== undefined) {
      schedule({ ...job, attempt: job.attempt + 1 }, delay);
    } else {
      failed.set(id, job);
      setStatus({ state: "error" });
    }
  } else if (!busy()) {
    setStatus({ state: failed.size ? "error" : "saved" });
  }
}

function queueSave(key: string, data: Json = valueFor(key)) {
  const uid = userId;
  if (!uid) return;
  const id = jobId(uid, key);
  mutations++;
  const revision = (revisions.get(id) ?? 0) + 1;
  failed.delete(id);
  revisions.set(id, revision);
  setStatus({ state: "saving" });
  schedule({ uid, key, data, attempt: 0, revision, generation }, SAVE_DELAY_MS);
}

/** Only listen while a signed-in Companion is mounted. Notifications are
 * invalidations only. Read the actual history through the authenticated client.
 * A small version check also covers projects without Realtime replication. */
export function watchCompanion() {
  const db = backend();
  const uid = userId;
  const session = generation;
  if (!db || !uid || loadBlocked || !settingsStore.get().saveChatHistory) return;
  const key = "companion-chat";
  const id = jobId(uid, key);
  let closed = false;
  let reading = false;
  let version: string | undefined;
  let polls = 0;
  let refreshAgain = false;
  const ready = () => !closed && generation === session && userId === uid &&
    !document.hidden && navigator.onLine !== false && settingsStore.get().saveChatHistory &&
    !scheduledJobs.has(id) && !inFlight.has(id) && !failed.has(id);

  async function refresh(force = false) {
    if (!ready()) return;
    if (reading) { refreshAgain = true; return; }
    reading = true;
    const revision = revisions.get(id);
    const valid = () => ready() && revision === revisions.get(id);
    try {
      if (!force && version && ++polls < 12) {
        const stamp = await db!.from("student_data").select("updated_at")
          .eq("user_id", uid!).eq("key", key).maybeSingle();
        if (!valid() || stamp.error || !stamp.data || stamp.data.updated_at === version) return;
      }
      const result = await db!.from("student_data").select("data, updated_at")
        .eq("user_id", uid!).eq("key", key).maybeSingle();
      if (!valid() || result.error || !result.data) return;
      const messages = result.data.data;
      if (!Array.isArray(messages) || !messages.every(m => m && typeof m === "object" &&
        !Array.isArray(m) && typeof m["id"] === "string" && typeof m["text"] === "string" &&
        (m["role"] === "student" || m["role"] === "companion"))) return;
      polls = 0;
      version = result.data.updated_at;
      if (JSON.stringify(messages) === JSON.stringify(chatStore.get())) return;
      applyingRemote = true;
      try { SYNCED[key]!.set(() => messages); }
      finally { applyingRemote = false; }
    } catch {
      // A transient read failure must never clear cached messages.
    } finally {
      reading = false;
      if (refreshAgain) { refreshAgain = false; void refresh(true); }
    }
  }

  const resume = () => { void refresh(true); };
  const interval = window.setInterval(() => void refresh(), 5000);
  window.addEventListener("online", resume);
  window.addEventListener("focus", resume);
  document.addEventListener("visibilitychange", resume);
  const channel = db.channel("companion-updates")
    .on("postgres_changes", { event: "*", schema: "public", table: "student_data",
      filter: "user_id=eq." + uid }, event => {
      if ("key" in event.new && event.new["key"] === key) resume();
    }).subscribe();
  resume();
  const close = () => {
    if (closed) return;
    closed = true;
    window.clearInterval(interval);
    window.removeEventListener("online", resume);
    window.removeEventListener("focus", resume);
    document.removeEventListener("visibilitychange", resume);
    void db.removeChannel(channel);
    unsubscribers = unsubscribers.filter(fn => fn !== close);
  };
  unsubscribers.push(close);
  return close;
}

let mutations=0;
let refreshing=false;
async function refreshDashboard(){
  const uid=userId, session=generation, start=mutations;
  if(!uid || refreshing || document.hidden || location.pathname!=="/" || !navigator.onLine || status.state!=="saved" || busy() || failed.size)return;
  const db=backend();
  if(!db)return;
  refreshing=true;
  try{
    const {data,error}=await db.from("student_data").select("key, data").eq("user_id",uid).in("key",Object.keys(SYNCED));
    if(error || !data || uid!==userId || generation!==session || location.pathname!=="/" ||
      !canRefresh(start,mutations,busy(),failed.size>0))return;
    const remote=new Map(data.map(row=>[row.key,row.data]));
    applyingRemote=true;
    try{
      for(const [key,store] of Object.entries(SYNCED)){
        if(!remote.has(key))continue;
        const value=key==="companion-chat" && !settingsStore.get().saveChatHistory ? [] : remote.get(key);
        if(JSON.stringify(store.get())!==JSON.stringify(value))store.set(()=>value);
      }
    }finally{applyingRemote=false}
  }catch{/* Retain the local snapshot during network failures. */}
  finally{refreshing=false}
}
function subscribeToStores() {
  unsubscribers = Object.entries(SYNCED).map(([key, store]) =>
    store.subscribe(() => {
      if (!applyingRemote && userId) queueSave(key);
    }),
  );
  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", onPageHide);
    window.addEventListener("focus",refreshDashboard);
    window.addEventListener("online",refreshDashboard);
    const poll=window.setInterval(refreshDashboard,60000);
    unsubscribers.push(()=>{
      window.clearInterval(poll);
      window.removeEventListener("focus",refreshDashboard);
      window.removeEventListener("online",refreshDashboard);
    });
    window.addEventListener("online", retryFailedSaves);
  }
}

function flushAll(): Promise<void[]> {
  const jobs = [...scheduledJobs.values()];
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  scheduledJobs.clear();
  return Promise.all(jobs.map((job) => save(job)));
}

/** Saves anything still waiting, then signs out and drops the account's in-memory data. */
export async function signOutStudent(discardFailed=false) {
  const signingOutUser = userId;
  const session=generation;
  const deadline=Date.now()+10000;
  await flushAll();
  while(busy() && session===generation && Date.now()<deadline)await wait(100);
  if(session!==generation || busy() || (!discardFailed && failed.size))throw new Error("Saves still outstanding");
  const db = backend();
  if (db) {
      const result = await db.auth.signOut();
      if (result.error) throw result.error;
  }
  if (userId === signingOutUser) stopSync({ clearLocal: true });
}

const onPageHide = () => void flushAll();
const wait = (delay: number) => new Promise<void>((resolve) => setTimeout(resolve, delay));

type AccountClient = NonNullable<ReturnType<typeof backend>>;

async function loadRows(db: AccountClient, uid: string, expectedGeneration: number) {
  for (let attempt = 0; ; attempt += 1) {
    let data: { key: string; data: Json }[] | null = null;
    let error: { message: string } | null = null;
    try {
      const result = await db.from("student_data").select("key, data").eq("user_id", uid).in("key",Object.keys(SYNCED));
      data = result.data;
      error = result.error;
    } catch (caught) {
      error = { message: caught instanceof Error ? caught.message : "Network request failed" };
    }
    if (uid !== userId || expectedGeneration !== generation) return null;
    if (!error) return data ?? [];

    console.error("[sync] load failed", error.message);
    const delay = RETRY_DELAYS_MS[attempt];
    if (delay === undefined) return null;
    await wait(delay);
  }
}

/** Loads the student's saved data, or uploads this browser's data on first sign-in. */
export async function startSync(uid: string, email: string | null, name: string | null = null) {
  if (userId === uid) return;
  const db = backend();
  if (!db) return;

  const previousUser = userId;
  // Only a guest's existing work may seed a previously empty account. Never carry A into B.
  const guestSnapshot = previousUser === null
    ? Object.fromEntries(Object.keys(SYNCED).map((key) => [key, valueFor(key)]))
    : null;

  deactivate();
  userId = uid;
  const activeGeneration = generation;
  setAllStoresScope(uid);
  setStatus({ state: "loading", email, name });

  const data = await loadRows(db, uid, activeGeneration);
  if (uid !== userId || activeGeneration !== generation) return;
  if (data === null) {
    loadBlocked = true;
    // Do not upload an incomplete cache over an account we could not read.
    setStatus({ state: "error" });
    return;
  }

  const remote = new Map(data.map((row) => [row.key, row.data]));
  applyingRemote = true;
  try {
    for (const [key, store] of Object.entries(SYNCED)) {
      if ((key === "companion-chat" || key === "companion-chats") && !settingsStore.get().saveChatHistory) {
        store.set(() => []);
      } else if (remote.has(key)) {
        store.set(() => remote.get(key));
      } else if (remote.size === 0 && guestSnapshot) {
        store.set(() => guestSnapshot[key]);
      }
    }
  } finally {
    applyingRemote = false;
  }
  subscribeToStores();

  for (const key of Object.keys(SYNCED)) {
    if (!remote.has(key)) queueSave(key);
    if ((key === "companion-chat" || key === "companion-chats") && !settingsStore.get().saveChatHistory) {
      const history = remote.get(key);
      if (Array.isArray(history) && history.length) queueSave(key, []);
    }
  }
  if (!busy()) setStatus({ state: failed.size ? "error" : "saved" });
}

function deactivate() {
  generation += 1;
  loadBlocked = false;
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  scheduledJobs.clear();
  revisions.clear();
  failed.clear();
  unsubscribers.forEach((unsubscribe) => unsubscribe());
  unsubscribers = [];
  if (typeof window !== "undefined") {
    window.removeEventListener("pagehide", onPageHide);
    window.removeEventListener("online", retryFailedSaves);
  }
  userId = null;
}

/** Stops saving and drops account state. Its cloud rows remain untouched. */
export function stopSync(opts: { clearLocal?: boolean } = {}) {
  deactivate();
  if (opts.clearLocal) resetAllStores();
  setAllStoresScope(null);
  setStatus({ state: "guest", email: null, name: null });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const guest: SyncStatus = { state: "guest", email: null, name: null };

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribe, () => status, () => guest);
}
