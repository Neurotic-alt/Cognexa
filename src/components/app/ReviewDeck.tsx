import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { QuizQuestion } from "@/lib/data/types";

/** A self-check queue. Never records a second score or calls the tutor. */
export function ReviewDeck({ cards }: { cards: QuizQuestion[] }) {
  const [queue, setQueue] = useState(cards);
  const [revealed, setRevealed] = useState(false);
  const current = queue[0];
  const advance = (repeat: boolean) => {
    if (!current) return;
    setRevealed(false);
    setQueue(repeat ? [...queue.slice(1), current] : queue.slice(1));
  };
  return (
    <details className="surface-card mb-5 max-w-3xl p-4">
      <summary className="cursor-pointer font-medium">Recall cards · {cards.length} questions</summary>
      <div className="mt-4 space-y-3" aria-live="polite">
        {current ? <>
          <p className="text-xs text-muted-foreground">{queue.length} left · Try recalling the answer before revealing it.</p>
          <p className="font-medium">{current.prompt}</p>
          {revealed ? <>
            <div className="space-y-2 rounded-xl bg-muted p-4 text-sm">
              <strong>{current.options[current.answerIndex]}</strong>
              <p>{current.explanation}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => advance(true)}>Show again</Button>
              <Button onClick={() => advance(false)}>Got it</Button>
            </div>
          </> : <Button variant="soft" onClick={() => setRevealed(true)}>Reveal answer</Button>}
        </> : <>
          <p>Deck complete. Your quiz score is unchanged.</p>
          <Button variant="outline" onClick={() => setQueue(cards)}>Restart cards</Button>
        </>}
      </div>
    </details>
  );
}
