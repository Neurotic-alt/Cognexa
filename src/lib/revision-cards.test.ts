import { describe, expect, it } from "vitest";
import type { QuizQuestion } from "./data/types";
import {
  MAX_REVISION_CARDS,
  PHOTO_QUESTION,
  cardsFromQuiz,
  gradeRevisionCard,
  mergeRevisionCards,
  photoRevisionCard,
  revisionCardsDue,
  type RevisionCard,
} from "./revision-cards";

const q = (id: string, prompt: string): QuizQuestion => ({
  id,
  subjectId: "biology",
  topicId: "cells",
  difficulty: "easy",
  prompt,
  options: ["Nucleus", "Ribosome", "Vacuole", "Cell wall"],
  answerIndex: 0,
  explanation: "The nucleus holds the DNA.",
});

const now = new Date(2026, 11, 30, 10, 0, 0);

describe("revision cards", () => {
  it("makes cards only for wrong or skipped quiz answers, due tomorrow", () => {
    const qs = [q("a", "Which organelle holds DNA?"), q("b", "Which organelle makes protein?"), q("c", "Skipped one")];
    const cards = cardsFromQuiz(qs, { a: 0, b: 2 }, now);
    expect(cards.map((c) => c.question)).toEqual(["Which organelle makes protein?", "Skipped one"]);
    expect(cards[0]?.answer).toContain("Nucleus");
    expect(cards[0]?.answer).toContain("The nucleus holds the DNA.");
    expect(cards[0]?.dueDate).toBe("2026-12-31");
    expect(cards[0]?.topicLabel).toBe("Cell Biology");
    expect(cards[0]?.subjectId).toBe("biology");
  });

  it("uses the typed subject name on custom quiz cards", () => {
    const custom: QuizQuestion = { ...q("x", "Custom question"), subjectId: "maths", subjectLabel: "Astronomy", topicId: "Stars" };
    const [card] = cardsFromQuiz([custom], {}, now);
    expect(card).toMatchObject({ subjectLabel: "Astronomy", topicLabel: "Stars" });
    expect(card?.subjectId).toBeUndefined();
  });

  it("makes a photo card from the note, or the first line of the reply", () => {
    const typed = photoRevisionCard("Why is the sky blue?", "Rayleigh scattering\nLong answer here.", { subjectId: "physics" }, now);
    expect(typed).toMatchObject({ source: "photo", question: "Why is the sky blue?", subjectId: "physics", dueDate: "2026-12-31" });
    const noNote = photoRevisionCard(PHOTO_QUESTION, "Solve x + 2 = 5\nx = 3", {}, now);
    expect(noNote?.question).toBe("Solve x + 2 = 5");
    expect(noNote?.answer).toBe("Solve x + 2 = 5\nx = 3");
    expect(photoRevisionCard("", "   ", {}, now)).toBeNull();
  });

  it("shortens long text and skips empty questions", () => {
    const long = { ...q("l", "word ".repeat(100)), explanation: "why ".repeat(300) };
    const [card] = cardsFromQuiz([long], {}, now);
    expect(card?.question.length).toBeLessThanOrEqual(300);
    expect(card?.answer.length).toBeLessThanOrEqual(600);
    expect(cardsFromQuiz([q("e", "   ")], {}, now)).toEqual([]);
  });

  it("keeps one card per question and caps the list", () => {
    const [first] = cardsFromQuiz([q("a", "Same question?")], {}, now);
    expect(first).toBeDefined();
    const original: RevisionCard = first!;
    const replaced = { ...original, answer: "New answer", dueDate: "2027-01-05" };
    const merged = mergeRevisionCards([original], [replaced]);
    expect(merged).toHaveLength(1);
    expect(merged[0]).toBe(replaced);
    expect(mergeRevisionCards([original], [])).toEqual([original]);

    const many = Array.from({ length: MAX_REVISION_CARDS + 10 }, (_, i) => ({
      ...original,
      id: `c${i}`,
      question: `Question ${i}`,
      createdAt: new Date(2026, 0, 1 + i).toISOString(),
    }));
    const capped = mergeRevisionCards(many, [first!]);
    expect(capped).toHaveLength(MAX_REVISION_CARDS);
    expect(capped.some((c) => c.id === "c0")).toBe(false);
  });

  it("lists only cards due on or before today, most overdue first", () => {
    const base: RevisionCard = cardsFromQuiz([q("a", "Card")], {}, now)[0]!;
    const cards = [
      { ...base, id: "future", question: "Future", dueDate: "2027-01-02" },
      { ...base, id: "today", question: "Today", dueDate: "2026-12-30" },
      { ...base, id: "old", question: "Old", dueDate: "2026-12-28" },
    ];
    expect(revisionCardsDue(cards, now).map((c) => c.id)).toEqual(["old", "today"]);
  });

  it("moves the due date out after correct recalls and back to tomorrow after a miss", () => {
    const card = cardsFromQuiz([q("a", "Card")], {}, now)[0]!;
    const one = gradeRevisionCard(card, true, now);
    expect(one.streak).toBe(1);
    expect(one.dueDate).toBe("2027-01-01");
    const two = gradeRevisionCard(one, true, now);
    expect(two.dueDate).toBe("2027-01-03");
    const missed = gradeRevisionCard(two, false, now);
    expect(missed.streak).toBe(0);
    expect(missed.dueDate).toBe("2026-12-31");
    let long = card;
    for (let i = 0; i < 10; i++) long = gradeRevisionCard(long, true, now);
    expect(long.dueDate).toBe("2027-01-29");
  });
});
