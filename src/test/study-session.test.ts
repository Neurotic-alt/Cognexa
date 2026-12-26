import { expect, it } from "vitest";
import { questionState, quizStreak, remainingSeconds } from "../lib/study-session";

it("counts consecutive local days once across a year boundary", () => {
  const today = new Date(2026, 0, 1, 9);
  expect(quizStreak(["2025-12-31T09:00", "2025-12-31T10:00", "2025-12-30T12:00"], today)).toBe(2);
  expect(quizStreak(["2025-12-30T12:00"], today)).toBe(0);
  expect(quizStreak(["2026-01-01T08:00", "2025-12-31T10:00"], today)).toBe(2);
  expect(quizStreak([], today)).toBe(0);
});

it("keeps unchecked answers private and distinguishes skips from open questions", () => {
  expect(questionState(undefined, false, 1, false)).toBe("Open");
  expect(questionState(undefined, true, 1, false)).toBe("Skipped");
  expect(questionState(undefined, false, 1, true)).toBe("Skipped");
  expect(questionState(0, false, 1, false)).toBe("Answered");
  expect(questionState(0, true, 0, false)).toBe("Correct");
  expect(questionState(0, false, 1, true)).toBe("Incorrect");
});

it("recovers from a delayed timer tick", () => {
  expect(remainingSeconds(5000, 2001)).toBe(3);
  expect(remainingSeconds(5000, 5001)).toBe(0);
});
