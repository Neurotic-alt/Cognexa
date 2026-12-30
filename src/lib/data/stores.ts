import { createPersistentStore } from "../store";
import { DEFAULT_SETTINGS, seedExams, seedQuizAttempts, seedTasks } from "./demo-data";
import type { ChatMessage } from "../companion";
import type { ChatSession } from "../chat-sessions";
import type { RevisionCard } from "../revision-cards";
import type {
  ActivityEvent,
  CustomQuizAttempt,
  ExamDate,
  QuizAttempt,
  StudentSettings,
  StudyTask,
} from "./types";

const today = () => {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
};

export const allTasksStore = createPersistentStore<StudyTask[]>("tasks", () => seedTasks(today()));
export const allExamsStore = createPersistentStore<ExamDate[]>("exams", () => seedExams(today()));
export const allQuizAttemptsStore = createPersistentStore<QuizAttempt[]>("quiz-attempts", () =>
  seedQuizAttempts(today()),
);
/** Quiz scores on subjects the student typed themselves. */
export const allCustomQuizAttemptsStore = createPersistentStore<CustomQuizAttempt[]>(
  "custom-quiz-attempts",
  () => [],
);
export const settingsStore = createPersistentStore<StudentSettings>("settings", () => ({
  ...DEFAULT_SETTINGS,
}));

export const allActivityStore = createPersistentStore<ActivityEvent[]>("activity", () => []);
/** Dates (yyyy-MM-dd) on which all three daily missions were completed. */
export const allMissionDaysStore = createPersistentStore<string[]>("mission-days", () => [], {
  stringList: true,
});
export const allChatStore = createPersistentStore<ChatMessage[]>("companion-chat", () => []);
/** Earlier Companion chats, kept so a new chat does not lose them. */
export const allChatSessionsStore = createPersistentStore<ChatSession[]>("companion-chats", () => []);
/** Short revision cards made from wrong quiz and photo answers. */
export const allRevisionCardsStore = createPersistentStore<RevisionCard[]>("revision-cards", () => []);

/** Recently asked prompts, kept per student to avoid repeated practice. */
export const allQuestionHistoryStore = createPersistentStore<string[]>("question-history", () => [], {
  stringList: true,
});

import type { PersistentStore } from "../store";
import { getExam } from "../study-context";
import { target } from "../preparation";

// Sync always reads the complete account. UI updates replace just one profile's slice.
function profileView<T extends object | string>(source: PersistentStore<T[]>): PersistentStore<T[]> {
  let previous: T[] | undefined;
  let prefs: StudentSettings | undefined;
  let visible: T[] = [];
  function split(rows: T[], settings: StudentSettings) {
    const goal = settings.preparation?.goal;
    const original = settings.originalGoal ?? goal;
    const plans = [...(settings.examProfiles ?? []).map(p=>p.plan),settings.preparation];
    const byExam = new Map<string,string>();
    for(const p of plans) if(p) {
      const label=getExam(target(p)).label;
      if(!byExam.has(label) || p.goal===original) byExam.set(label,p.goal);
    }
    const shown: T[] = [], hidden: T[] = [];
    for (const row of rows) {
      const meta = row as {profileKey?:string;exam?:string};
      const marker = typeof row === "string" ? /^@profile:([a-z-]+):/.exec(row) : null;
      const owner = marker?.[1] ?? meta.profileKey ?? (meta.exam ? byExam.get(meta.exam) : undefined) ?? original;
      if (owner !== goal) hidden.push(row);
      else shown.push(marker ? (String(row).slice(marker[0].length) as T) : row);
    }
    return {shown,hidden,goal};
  }
  return {
    ...source,
    get() {
      const rows = source.get(), settings = settingsStore.get();
      if (previous !== rows || prefs !== settings) {
        visible = split(rows, settings).shown;
        previous = rows;
        prefs = settings;
      }
      return visible;
    },
    set(update) {
      source.set(rows=>{
        const {shown,hidden,goal} = split(rows,settingsStore.get());
        const edited = update(shown);
        return [...hidden,...edited.map(row=> !goal ? row : typeof row === "string"
          ? ("@profile:"+goal+":"+row) as T : Object.assign({},row,{profileKey:goal}))];
      });
    },
    subscribe(listener) {
      const a=source.subscribe(listener), b=settingsStore.subscribe(listener);
      return ()=>{a();b();};
    }
  };
}
export const tasksStore = profileView(allTasksStore);
export const examsStore = profileView(allExamsStore);
export const quizAttemptsStore = profileView(allQuizAttemptsStore);
export const customQuizAttemptsStore = profileView(allCustomQuizAttemptsStore);
export const activityStore = profileView(allActivityStore);
export const chatStore = profileView(allChatStore);
export const chatSessionsStore = profileView(allChatSessionsStore);
export const revisionCardsStore = profileView(allRevisionCardsStore);
export const missionDaysStore = profileView(allMissionDaysStore);
export const questionHistoryStore = profileView(allQuestionHistoryStore);


// Reports belong to an account, never to the guest cache or a shareable URL.
export async function submitAIReport(source:"Companion"|"Quiz",reason:string,excerpt:string){
  const {backend}=await import("./backend");
  const db=backend();
  if(!db)throw new Error("Sign in required");
  const result=await db.auth.getUser();
  const uid=result.data.user?.id;
  if(result.error||!uid)throw new Error("Sign in required");
  const report={source,reason:reason.slice(0,60),excerpt:excerpt.trim().slice(0,600),created:new Date().toISOString()};
  const saved=await db.from("student_data").insert({user_id:uid,key:"ai-report-"+crypto.randomUUID(),data:report});
  if(saved.error)throw new Error("Report not saved");
}
