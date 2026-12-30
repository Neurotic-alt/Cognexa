import { addDays } from "date-fns";
import type { QuizQuestion, SubjectId } from "./data/types";
import { getTopicName } from "./data/subjects";
import { newId, toISODate } from "./planner";

/** A short card made from a wrong quiz answer or a wrong photo answer. */
export interface RevisionCard {
  id: string;
  source: "quiz" | "photo";
  question: string;
  answer: string;
  subjectId?: SubjectId;
  subjectLabel?: string;
  topicLabel?: string;
  /** ISO timestamp. */
  createdAt: string;
  /** yyyy-MM-dd: the Revision Due date when the card comes back. */
  dueDate: string;
  /** Correct recalls in a row. It sets the next review date. */
  streak: number;
}

export const MAX_REVISION_CARDS = 300;
const QUESTION_MAX = 300;
const ANSWER_MAX = 600;
const STREAK_MAX = 5;
/** Student text saved with a photo when the student typed no note. */
export const PHOTO_QUESTION = "Solve the question in this photo step by step.";

const clean = (text: string) => text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
const shorten = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
/** Cards with the same question text are the same card. */
export const cardKey = (question: string) => question.replace(/\s+/g, " ").trim().toLowerCase();

/** Days until the next review: 1 day after a miss, then 2, 4, 8, 16 and up to 30 days. */
export function nextReviewDate(today: Date, streak: number) {
  return toISODate(addDays(today, Math.min(30, 2 ** streak)));
}

/** Card for one quiz question: the prompt on the front, the right answer and why on the back. */
export function quizRevisionCard(q: QuizQuestion, now = new Date()): RevisionCard | null {
  const question = shorten(clean(q.prompt), QUESTION_MAX);
  const correct = q.options[q.answerIndex] ?? "";
  const answer = shorten(clean([correct, q.explanation].filter(Boolean).join("\n")), ANSWER_MAX);
  if (!question || !answer) return null;
  return {
    id: newId("rev"),
    source: "quiz",
    question,
    answer,
    ...(q.subjectLabel ? { subjectLabel: q.subjectLabel } : { subjectId: q.subjectId }),
    topicLabel: q.subjectLabel ? q.topicId : getTopicName(q.subjectId, q.topicId),
    createdAt: now.toISOString(),
    dueDate: nextReviewDate(now, 0),
    streak: 0,
  };
}

/** Cards for the questions the student got wrong or skipped. */
export function cardsFromQuiz(
  questions: QuizQuestion[],
  answers: Record<string, number | undefined>,
  now = new Date(),
): RevisionCard[] {
  return questions
    .filter((q) => answers[q.id] !== q.answerIndex)
    .map((q) => quizRevisionCard(q, now))
    .filter((c): c is RevisionCard => c !== null);
}

/** Card for a photo question the student got wrong. */
export function photoRevisionCard(
  question: string,
  reply: string,
  labels: { subjectId?: SubjectId; subjectLabel?: string; topicLabel?: string } = {},
  now = new Date(),
): RevisionCard | null {
  const full = clean(reply);
  if (!full) return null;
  const typed = clean(question);
  const firstLine = full.split("\n").find((line) => line.trim()) ?? "";
  const front = shorten(
    typed && typed !== PHOTO_QUESTION ? typed : firstLine || "Photo question",
    QUESTION_MAX,
  );
  return {
    id: newId("rev"),
    source: "photo",
    question: front,
    answer: shorten(full, ANSWER_MAX),
    ...labels,
    createdAt: now.toISOString(),
    dueDate: nextReviewDate(now, 0),
    streak: 0,
  };
}

/**
 * Adds new cards. A card with the same question is replaced, so it is not
 * listed twice, and its review date starts again from tomorrow.
 */
export function mergeRevisionCards(existing: RevisionCard[], incoming: RevisionCard[]): RevisionCard[] {
  const keys = new Set<string>();
  const fresh: RevisionCard[] = [];
  for (let i = incoming.length - 1; i >= 0; i--) {
    const card = incoming[i] as RevisionCard;
    const key = cardKey(card.question);
    if (!key || keys.has(key)) continue;
    keys.add(key);
    fresh.unshift(card);
  }
  if (!fresh.length) return existing;
  const merged = [...fresh, ...existing.filter((c) => !keys.has(cardKey(c.question)))];
  if (merged.length <= MAX_REVISION_CARDS) return merged;
  return [...merged]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX_REVISION_CARDS);
}

/** Cards whose Revision Due date has arrived, most overdue first. */
export function revisionCardsDue(cards: RevisionCard[], today: Date): RevisionCard[] {
  const day = toISODate(today);
  return cards
    .filter((c) => c.dueDate <= day)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.createdAt.localeCompare(b.createdAt));
}

/** "Got it" moves the card further out; "Review tomorrow" resets it to 1 day. */
export function gradeRevisionCard(card: RevisionCard, known: boolean, today: Date): RevisionCard {
  const streak = known ? Math.min(card.streak + 1, STREAK_MAX) : 0;
  return { ...card, streak, dueDate: nextReviewDate(today, streak) };
}
