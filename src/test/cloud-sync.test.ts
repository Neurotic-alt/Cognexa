import { hasStorageWarning } from "@/lib/store";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Json } from "@/integrations/supabase/types";

const mocks = vi.hoisted(() => ({
  rows: new Map<string, Map<string, Json>>(),
  loadErrors: [] as { message: string }[],
  saveErrors: [] as { message: string }[],
  saveWaits: [] as Promise<void>[],
  loads: [] as string[],
  upserts: [] as { user_id: string; key: string; data: Json }[],
}));

vi.mock("@/lib/data/backend", () => ({
  backend: () => ({
    channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
    removeChannel: () => Promise.resolve(),
    from: (_table: string) => ({
      select: (_columns: string) => ({
        eq: (_column: string, uid: string) => {
          if (_columns.includes("updated_at")) {
            return { eq: (_field: string, key: string) => ({
              maybeSingle: async () => {
                const value = mocks.rows.get(uid)?.get(key);
                return { data: { data: value, updated_at: JSON.stringify(value) }, error: null };
              }
            }) };
          }
          mocks.loads.push(uid);
          const error = mocks.loadErrors.shift() ?? null;
          const data = [...(mocks.rows.get(uid)?.entries() ?? [])].map(([key, value]) => ({
            key,
            data: value,
          }));
          return {in: (_field:string,keys:string[])=>Promise.resolve({ data:data.filter(row=>keys.includes(row.key)), error })};
        },
      }),
      upsert: (row: { user_id: string; key: string; data: Json }) => {
        mocks.upserts.push({ ...row, data: structuredClone(row.data) });
        const waiting = mocks.saveWaits.shift() ?? Promise.resolve();
        return waiting.then(() => ({ error: mocks.saveErrors.shift() ?? null }));
      },
    }),
    auth: { signOut: () => Promise.resolve({ error: null }) },
  }),
}));

import { watchCompanion, accountLoadBlocked, retryFailedSaves, signOutStudent, startSync, stopSync } from "@/lib/data/cloud-sync";
import { settingsStore, tasksStore, chatStore, missionDaysStore, questionHistoryStore } from "@/lib/data/stores";

import { switchProfile } from "@/lib/preparation";

it("restores two profiles and their separate planners from remote rows after clearing the browser",async()=>{
  seedAccount("multi");
  await startSync("multi",null);
  settingsStore.set(s=>({...s,yearGroup:"Class 11",preparation:{goal:"sat",board:"CBSE",includeBoards:false,examDate:""}}));
  tasksStore.set(()=>[{id:"a",date:"2027-01-01",title:"Algebra",subjectId:"maths",done:false,durationMin:30}]);
  settingsStore.set(s=>switchProfile(s,"act"));
  expect(tasksStore.get()).toEqual([]);
  tasksStore.set(()=>[{id:"b",date:"2027-01-02",title:"Reading",subjectId:"english",done:false,durationMin:20}]);
  await vi.advanceTimersByTimeAsync(5000);
  for(const row of mocks.upserts) mocks.rows.get(row.user_id)?.set(row.key,row.data);
  stopSync({clearLocal:true});
  window.localStorage.clear();
  await startSync("multi",null);
  expect(tasksStore.get().map(t=>t.id)).toEqual(["b"]);
  settingsStore.set(s=>switchProfile(s,"sat"));
  expect(tasksStore.get().map(t=>t.id)).toEqual(["a"]);
});

const baseRows: Record<string, Json> = {
  "question-history": [],
  tasks: [],
  exams: [],
  "quiz-attempts": [],
  "custom-quiz-attempts": [],
  settings: {},
  activity: [],
  "mission-days": [],
  "companion-chat": [],
  "companion-chats": [],
  "revision-cards": [],
};

function seedAccount(uid: string, overrides: Record<string, Json> = {}) {
  mocks.rows.set(uid, new Map(Object.entries({ ...baseRows, ...overrides })));
}

beforeEach(() => {
  stopSync({ clearLocal: true });
  window.localStorage.clear();
  mocks.rows.clear();
  mocks.loadErrors = [];
  mocks.saveErrors = [];
  mocks.saveWaits = [];
  mocks.loads = [];
  mocks.upserts = [];
  vi.useFakeTimers();
});

afterEach(() => {
  stopSync({ clearLocal: true });
  vi.useRealTimers();
});

describe("Account-scoped cloud sync", () => {
  it("keeps caches and queued saves separate when switching accounts and signing out", async () => {
    seedAccount("user-a", {
      "question-history": ["Account A saved question"],
      "mission-days": ["2026-12-01"],
    });
    seedAccount("user-b", {
      "question-history": ["Account B saved question"],
      "mission-days": ["2026-12-05"],
    });

    await startSync("user-a", "a@example.com");
    questionHistoryStore.set((previous) => [...previous, "Account A pending question"]);

    // Switch before A's delayed save runs. It must not be retargeted to B.
    await startSync("user-b", "b@example.com");
    await vi.advanceTimersByTimeAsync(20_000);

    expect(questionHistoryStore.get()).toEqual(["Account B saved question"]);
    expect(missionDaysStore.get()).toEqual(["2026-12-05"]);
    expect(mocks.upserts.filter((row) => row.user_id === "user-b")).toEqual([]);
    expect(window.localStorage.getItem("revisewise:v1:user:user-a:question-history"))
      .toContain("Account A pending question");
    expect(window.localStorage.getItem("revisewise:v1:user:user-b:question-history"))
      .not.toContain("Account A pending question");

    await signOutStudent();
    expect(questionHistoryStore.get()).toEqual([]);
    expect(missionDaysStore.get()).toEqual([]);
  });

  it("keeps an in-flight save addressed to its original account during a switch", async () => {
    seedAccount("user-a");
    seedAccount("user-b", { "question-history": ["Account B question"] });
    await startSync("user-a", "a@example.com");

    let releaseSave = () => {};
    mocks.saveWaits = [new Promise<void>((resolve) => { releaseSave = resolve; })];
    questionHistoryStore.set(() => ["Account A in-flight question"]);
    await vi.advanceTimersByTimeAsync(800);
    expect(mocks.upserts).toHaveLength(1);
    expect(mocks.upserts[0]?.user_id).toBe("user-a");

    await startSync("user-b", "b@example.com");
    releaseSave();
    await vi.advanceTimersByTimeAsync(20_000);

    expect(questionHistoryStore.get()).toEqual(["Account B question"]);
    expect(mocks.upserts.filter((row) => row.user_id === "user-b")).toEqual([]);
  });

  it("retries a failed save after 1 second and preserves the new value", async () => {
    seedAccount("user-a");
    await startSync("user-a", "a@example.com");
    mocks.saveErrors = [{ message: "offline" }];

    questionHistoryStore.set(() => ["Recovered question"]);
    await vi.advanceTimersByTimeAsync(800);
    expect(mocks.upserts).toHaveLength(1);

    await vi.advanceTimersByTimeAsync(999);
    expect(mocks.upserts).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);

    expect(mocks.upserts).toHaveLength(2);
    expect(mocks.upserts[1]).toMatchObject({
      user_id: "user-a",
      key: "question-history",
      data: ["Recovered question"],
    });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(mocks.upserts).toHaveLength(2);
  });

  it("uses 1, 2 and 4 second backoff, then stops retrying", async () => {
    seedAccount("user-a");
    await startSync("user-a", "a@example.com");
    mocks.saveErrors = Array.from({ length: 8 }, () => ({ message: "offline" }));

    missionDaysStore.set(() => ["2026-12-13"]);
    await vi.advanceTimersByTimeAsync(800);
    expect(mocks.upserts).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(mocks.upserts).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(2000);
    expect(mocks.upserts).toHaveLength(3);
    await vi.advanceTimersByTimeAsync(4000);
    expect(mocks.upserts).toHaveLength(4);

    await vi.advanceTimersByTimeAsync(60_000);
    expect(mocks.upserts).toHaveLength(4);
  });

  it("retries a failed account load automatically", async () => {
    seedAccount("user-a", { "question-history": ["Loaded after recovery"] });
    mocks.loadErrors = [{ message: "offline" }];

    const loading = startSync("user-a", "a@example.com");
    expect(mocks.loads).toEqual(["user-a"]);
    await vi.advanceTimersByTimeAsync(1000);
    await loading;

    expect(mocks.loads).toEqual(["user-a", "user-a"]);
    expect(questionHistoryStore.get()).toEqual(["Loaded after recovery"]);
  });

  it("preserves guest progress when a new account has no saved rows", async () => {
    questionHistoryStore.set(() => ["Guest question to preserve"]);
    missionDaysStore.set(() => ["2026-12-12"]);
    mocks.rows.set("new-user", new Map());

    await startSync("new-user", "new@example.com");
    await vi.advanceTimersByTimeAsync(800);

    expect(mocks.upserts.find((row) => row.key === "question-history")).toMatchObject({
      user_id: "new-user",
      data: ["Guest question to preserve"],
    });
    expect(mocks.upserts.find((row) => row.key === "mission-days")).toMatchObject({
      user_id: "new-user",
      data: ["2026-12-12"],
    });
  });
});

it("restores guest work immediately for a blank account only", async () => {
  questionHistoryStore.set(() => ["My practice"]);
  await startSync("empty", null);
  expect(questionHistoryStore.get()).toEqual(["My practice"]);
  seedAccount("second");
  await startSync("second", null);
  expect(questionHistoryStore.get()).toEqual([]);
});

it("does not restore old messages after history is turned off", async () => {
  seedAccount("private", { settings: { saveChatHistory: false }, "companion-chat": [{ text: "old" }] });
  await startSync("private", null);
  expect(chatStore.get()).toEqual([]);
  await vi.advanceTimersByTimeAsync(900);
  expect(mocks.upserts).toEqual([{ user_id: "private", key: "companion-chat", data: [], updated_at: expect.any(String) }]);
});

it("blocks writes when account loading never succeeds", async () => {
  mocks.loadErrors = Array(4).fill({message: "offline"});
  const loading = startSync("offline", null);
  await vi.advanceTimersByTimeAsync(8000);
  await loading;
  expect(accountLoadBlocked()).toBe(true);
  questionHistoryStore.set(() => ["new"]);
  await vi.advanceTimersByTimeAsync(1000);
  expect(mocks.upserts).toEqual([]);
});

it("recovers an exhausted save without replaying successful keys", async () => {
  seedAccount("reconnect");
  await startSync("reconnect", null);
  mocks.saveErrors = Array(4).fill({message: "offline"});
  missionDaysStore.set(() => ["2026-12-01"]);
  await vi.advanceTimersByTimeAsync(9000);
  expect(retryFailedSaves()).toBe(true);
  await vi.advanceTimersByTimeAsync(1);
  expect(mocks.upserts).toHaveLength(5);
  expect(retryFailedSaves()).toBe(false);
});

it("retains progress in memory and clears the warning after storage recovers", () => {
  const original = Storage.prototype.setItem;
  try {
    Storage.prototype.setItem = () => { throw new Error("quota"); };
    missionDaysStore.set(() => ["2026-12-02"]);
    expect(hasStorageWarning()).toBe(true);
    expect(missionDaysStore.get()).toEqual(["2026-12-02"]);
  } finally {
    Storage.prototype.setItem = original;
  }
  missionDaysStore.set(days => [...days]);
  expect(hasStorageWarning()).toBe(false);
});

it("updates open chat without writing received messages back", async () => {
  seedAccount("reader", { settings: {saveChatHistory:true} });
  await startSync("reader", null);
  const close = watchCompanion();
  await vi.advanceTimersByTimeAsync(10);
  const incoming = [{id:"m1", text:"hello", role:"student"}];
  mocks.rows.get("reader")!.set("companion-chat", incoming);
  await vi.advanceTimersByTimeAsync(6000);
  expect(chatStore.get()).toEqual(incoming);
  expect(mocks.upserts).toHaveLength(0);
  close?.();
  mocks.rows.get("reader")!.set("companion-chat", []);
  await vi.advanceTimersByTimeAsync(6000);
  expect(chatStore.get()).toEqual(incoming);
});

it("drops a stale read after a local edit or account switch", async () => {
  const incoming = [{id:"m1", text:"from A", role:"student"}];
  seedAccount("A", {settings:{saveChatHistory:true}, "companion-chat": incoming});
  seedAccount("B");
  await startSync("A", null);
  watchCompanion();
  chatStore.set(() => []);
  await vi.advanceTimersByTimeAsync(100);
  expect(chatStore.get()).toEqual([]);
  await startSync("B", null);
  await vi.advanceTimersByTimeAsync(6000);
  expect(chatStore.get()).toEqual([]);
});

it("ignores remote messages with history off", async () => {
  seedAccount("private", {settings:{saveChatHistory:false}});
  await startSync("private", null);
  expect(watchCompanion()).toBeUndefined();
});
