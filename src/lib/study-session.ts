/** Calendar days, including yesterday while today's practice is still pending. */
export function quizStreak(dates: string[], today: Date) {
  const active = new Set(dates.map(value => new Date(value).toDateString()));
  const cursor = new Date(today);
  cursor.setHours(12, 0, 0, 0);
  if (!active.has(cursor.toDateString())) cursor.setDate(cursor.getDate() - 1);
  let count = 0;
  while (active.has(cursor.toDateString()) && Number.isFinite(cursor.getTime())) {
    count++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return count;
}

export function questionState(answer: number | undefined, checked: boolean, correct: number, results: boolean) {
  if (answer === undefined) return checked || results ? "Skipped" : "Open";
  if (!checked && !results) return "Answered";
  return answer === correct ? "Correct" : "Incorrect";
}

export function remainingSeconds(deadline: number, now: number) {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}
