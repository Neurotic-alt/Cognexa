import { SUBJECTS, getTopicName } from "./data/subjects";
import type { StudentSettings, SubjectId, QuizAttempt } from "./data/types";
import { isExamId, type ExamId } from "./study-context";
import { revisionDue, weakAreas } from "./learning";

export type Prep = NonNullable<StudentSettings["preparation"]>;
export const goals = {
  school: "School exams", boards: "Board exams", jee: "JEE Main",
  "jee-advanced": "JEE Advanced", neet: "NEET", cuet: "CUET", other: "Other"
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
  const ids: SubjectId[] = exam === "neet" ? ["biology", "physics", "chemistry"] :
    exam === "jee" || exam === "jee-advanced" ? ["maths","physics","chemistry"] : [];
  return ids.length ? ids.map(id => SUBJECTS.find(s => s.id === id)!) : SUBJECTS;
}
export function relevant(attempts: QuizAttempt[], plan?: Prep) {
  if (!plan) return attempts;
  const ids = subjectsFor(target(plan)).map(s => s.id);
  return attempts.filter(a => !a.isDemo && ids.includes(a.subjectId));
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
  const topic = subjects.length === 3 ? starters[least.id] : undefined;
  return { subject: least.id, topic: topic ?? least.topics[0]!.name,
    reason: rows.length ? "Balance your practice" : "Start with a diagnostic", count: 5 };
}
