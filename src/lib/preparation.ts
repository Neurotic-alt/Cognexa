import { SUBJECTS, getTopicName } from "./data/subjects";
import type { StudentSettings, SubjectId, QuizAttempt } from "./data/types";
import { getExam, isExamId, type ExamId } from "./study-context";
import { revisionDue, weakAreas } from "./learning";

export type Prep = NonNullable<StudentSettings["preparation"]>;
export const goals = {
  school: "School exams", boards: "Board exams", jee: "JEE Main",
  "jee-advanced": "JEE Advanced", neet: "NEET", cuet: "CUET", sat: "SAT", act: "ACT", university:"University", subject:"Single subject", other: "Other"
};
export const levels = ["Class 8","Class 9","Class 10","Class 11","Class 12","Dropper / Repeat year"];
export const boards = ["CBSE","ICSE","Maharashtra State Board","Other State Board","IB","IGCSE","Other"];
export function eligible(goal: Prep["goal"], level: string) {
  if (goal === "cuet") return level === levels[4] || level === levels[5];
  if (goal === "jee" || goal === "jee-advanced" || goal === "neet") return levels.slice(3).includes(level);
  return true;
}
export function boardExam(board: string): ExamId {
  return board === "CBSE" ? "cbse" : board === "ICSE" ? "icse" :
    board === "Maharashtra State Board" ? "maharashtra" : "general";
}
export function target(p: Prep): ExamId {
  if (p.goal === "school" || p.goal === "boards") return boardExam(p.board);
  return isExamId(p.goal) ? p.goal : "general";
}
export function subjectsFor(exam?: ExamId) {
  const ids: SubjectId[] = exam === "mht-cet" ? ["maths","physics","chemistry","biology"] : exam === "sat" || exam === "act" ? ["english","maths"] : exam === "neet" ? ["biology", "physics", "chemistry"] :
    exam === "jee" || exam === "jee-advanced" ? ["maths","physics","chemistry"] : [];
  return ids.length ? ids.map(id => SUBJECTS.find(s => s.id === id)!) : SUBJECTS;
}
export function relevant(attempts: QuizAttempt[], plan?: Prep) {
  if (!plan) return attempts;
  const ids = subjectsFor(target(plan)).map(s => s.id);
  return attempts.filter(a => !a.isDemo && (!a.exam || a.exam === getExam(target(plan)).label) && ids.includes(a.subjectId));
}
export function recommend(plan: Prep, level: string, attempts: QuizAttempt[], today: Date) {
  const rows = relevant(attempts, plan);
  const due = revisionDue(rows, today)[0];
  const weak = weakAreas(rows)[0];
  const priority = due ?? weak;
  if (priority) return {
    subject: priority.subjectId, topic: getTopicName(priority.subjectId, priority.topicId),
    reason: due ? "Due for revision" : "Needs practice", count: 10
  };
  const subjects = subjectsFor(target(plan));
  const least = subjects.reduce((best, s) => {
    const total = (id: SubjectId) => rows.filter(a => a.subjectId === id).reduce((n,a) => n+a.total,0);
    return total(s.id) < total(best.id) ? s : best;
  });
  const advanced = level !== "Class 11";
  const starters: Partial<Record<SubjectId,string>> = {
    biology: advanced ? "Principles of inheritance" : "Cell structure",
    maths: advanced ? "Continuity and differentiability" : "Straight lines",
    physics: advanced ? "Electric charges and fields" : "Laws of motion",
    chemistry: advanced ? "Electrochemistry" : "Atomic structure"
  };
  const topic = plan.goal === "sat" || plan.goal === "act" ? (least.id === "maths" ? "Algebra and functions" : plan.goal === "sat" ? "Reading and Writing" : "English conventions") : subjects.length === 3 ? starters[least.id] : undefined;
  return { subject: least.id, topic: topic ?? least.topics[0]!.name,
    reason: rows.length ? "Balance your practice" : "Start with a diagnostic", count: 5 };
}

export function switchProfile(s: StudentSettings, goal: Prep["goal"]): StudentSettings {
  const active = s.preparation;
  if (!active || active.goal === goal) return s;
  const saved = s.examProfiles ?? [];
  const selected = saved.find(p => p.plan.goal === goal);
  const remaining = saved.filter(p => p.plan.goal !== goal && p.plan.goal !== active.goal);
  const preparation = selected?.plan ?? { goal, board: active.board, examDate: "", includeBoards: false };
  return {
    ...s, originalGoal:s.originalGoal ?? active.goal, preparation, curriculum: preparation.board,
    yearGroup: selected?.yearGroup ?? (eligible(goal,s.yearGroup) ? s.yearGroup : goal === "cuet" ? "Class 12" : "Class 11"),
    dailyGoalMin: selected?.dailyGoalMin ?? s.dailyGoalMin,
    sessionLengthMin: selected?.sessionLengthMin ?? s.sessionLengthMin,
    examProfiles: [...remaining, {plan:active, yearGroup:s.yearGroup, dailyGoalMin:s.dailyGoalMin, sessionLengthMin:s.sessionLengthMin}]
  };
}
