import { describe, expect, it } from "vitest";
import { normalizeStored } from "@/lib/store";
import { greetingName } from "@/lib/greeting";
import { missionDaysStore, questionHistoryStore } from "@/lib/data/stores";

const defaults = () => ({ name: "", dailyGoalMin: 60, reminders: true });

describe("Loading saved account data safely", () => {
  it("uses an empty list when a saved list is null or not a list", () => {
    expect(normalizeStored(null, () => [])).toEqual([]);
    expect(normalizeStored({}, () => [])).toEqual([]);
    expect(normalizeStored([null, { id: "a" }, 3], () => [])).toEqual([{ id: "a" }]);
  });
  it("fills missing or null settings with defaults", () => {
    expect(normalizeStored([], defaults)).toEqual(defaults());
    expect(normalizeStored({ name: null, dailyGoalMin: 30 }, defaults)).toEqual({
      name: "", dailyGoalMin: 30, reminders: true,
    });
    expect(normalizeStored({ name: 5 }, defaults).name).toBe("");
  });
  it("greets Student when a signed-in account has no name or email", () => {
    expect(greetingName({ signedIn: true, settingsName: undefined, accountName: null, email: null })).toBe("Student");
  });

  it("preserves question history and completed mission days when read back from storage", () => {
    window.localStorage.clear();
    questionHistoryStore.set(() => ["Solve x² − 5x + 6 = 0"]);
    missionDaysStore.set(() => ["2026-12-13"]);

    // Force both stores to discard memory and read their browser copies again.
    questionHistoryStore.setScope("temporary-scope");
    missionDaysStore.setScope("temporary-scope");
    questionHistoryStore.setScope(null);
    missionDaysStore.setScope(null);

    expect(questionHistoryStore.get()).toEqual(["Solve x² − 5x + 6 = 0"]);
    expect(missionDaysStore.get()).toEqual(["2026-12-13"]);
  });
});
