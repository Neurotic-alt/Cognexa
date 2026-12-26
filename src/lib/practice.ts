import type { QuizQuestion, SubjectId } from "./data/types";

/** Return a fresh permutation without changing source order or answer keys. */
export function shuffle<T>(items: readonly T[], random = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

export function reorderOptions(q: QuizQuestion, random = Math.random): QuizQuestion {
  const order = shuffle(q.options.map((_, i) => i), random);
  return { ...q, options: order.map(i => q.options[i]!), answerIndex: order.indexOf(q.answerIndex) };
}

/** Keep calculations in whole units. Three common mistakes plus the exact result. */
export function numericalPractice(seed: number): QuizQuestion[] {
  const n = 2 + Math.abs(Math.trunc(seed)) % 12;
  function make(subjectId: SubjectId, topicId: string, prompt: string, value: number,
    unit: string, steps: string[]): QuizQuestion {
    return {
      id: "drill-" + n + "-" + topicId, subjectId, topicId, difficulty: "medium",
      prompt, answerIndex: 0, steps, explanation: steps.at(-1)!,
      options: [value, value + 1, value - 1, value * 2].map(x => (x + " " + unit).trim())
    };
  }
  return [
    make("physics", "forces", "A " + n + " kg cart moving at 6 m/s catches an identical stationary cart. They stick. What is their total kinetic energy after impact?", 9*n, "J", [
      "Conserve momentum. The combined mass is " + (2*n) + " kg, moving at 3 m/s.",
      "K = ½ × " + (2*n) + " × 3² = " + (9*n) + " J."
    ]),
    make("physics", "electricity", "A " + n + " Ω resistor carries a steady current of 3 A for 4 s. How much heat is produced?", 36*n, "J", [
      "Electrical power is I²R = 9 × " + n + " W.",
      "Multiply by 4 s to get " + (36*n) + " J."
    ]),
    make("maths", "geometry", "A straight line cuts both positive coordinate axes at equal distances from the origin. It passes through (" + n + ", 5). Find its x-intercept.", n+5, "", [
      "Write the intercept form as x/a + y/a = 1, so x + y = a.",
      "Substitution gives a = " + n + " + 5 = " + (n+5) + "."
    ]),
    make("maths", "algebra", "The roots of x² − " + (n+2) + "x + " + (2*n) + " = 0 are p and q. Find p² + q².", n*n+4, "", [
      "Use p + q = " + (n+2) + " and pq = " + (2*n) + ".",
      "Then (p + q)² − 2pq = " + (n*n+4) + "."
    ]),
    make("chemistry", "atoms", "How many moles of oxygen atoms are in " + n + " moles of aluminium sulfate, Al₂(SO₄)₃?", 12*n, "mol", [
      "Three sulfate groups contain 3 × 4 = 12 oxygen atoms per formula unit.",
      "Multiply " + n + " by 12 to get " + (12*n) + " mol of oxygen atoms."
    ])
  ];
}
