import { expect, it } from "vitest";
import { numericalPractice, reorderOptions, shuffle } from "../lib/practice";
import { QUESTION_BANK } from "../lib/data/question-bank";
import { markQuiz } from "../lib/quiz";

it("retains answer keys when choices move and leaves the original array intact", () => {
  const original = JSON.stringify(QUESTION_BANK);
  for (const q of QUESTION_BANK) {
    const next = reorderOptions(q, () => 0.25);
    expect(next.options[next.answerIndex]).toBe(q.options[q.answerIndex]);
    expect(new Set(next.options).size).toBe(4);
    expect(!!q.explanation).toBe(true);
  }
  expect(JSON.stringify(QUESTION_BANK)).toBe(original);
  expect(new Set(QUESTION_BANK.map(q => q.id)).size).toBe(QUESTION_BANK.length);
});

it("checks every generated numerical variant against independent calculations", () => {
  for (let seed = 0; seed < 12; seed++) {
    const n = seed + 2;
    const expected = [n * (6 / 2) ** 2, 4 * 3 * (3 * n), 5 + n, 2 ** 2 + n ** 2, n * 3 * 4];
    const batch = numericalPractice(seed);
    expect(batch.length).toBe(5);
    batch.forEach((q, i) => {
      const next = reorderOptions(q, () => 0.6);
      expect(parseFloat(next.options[next.answerIndex]!)).toBe(expected[i]);
      expect(new Set(next.options).size).toBe(4);
    });
  }
});

it("supports negative marks, skips and reordered retakes", () => {
  const quiz = shuffle(numericalPractice(4), () => 0.15);
  const score = markQuiz(quiz, { [quiz[0]!.id]: 0, [quiz[1]!.id]: 2 }, {correct: 4, wrong: -1});
  expect(score.marks).toBe(3);
  expect(score.unanswered).toBe(3);
  expect(score.maxMarks).toBe(20);
});
