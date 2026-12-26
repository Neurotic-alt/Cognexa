import { settingsStore } from "@/lib/data/stores";
import { useStore } from "@/lib/store";
import { useEffect, useState } from "react";
import { remainingSeconds } from "@/lib/study-session";
import { Button } from "@/components/ui/button";

export function FocusClock() {
  const preferred = useStore(settingsStore)?.sessionLengthMin ?? 25;
  const [minutes, setMinutes] = useState(25);
  const [seconds, setSeconds] = useState(1500);
  const [until, setUntil] = useState<number | null>(null);
  const reset = (duration: number) => {
    setUntil(null);
    setMinutes(duration);
    setSeconds(duration * 60);
  };
  useEffect(() => {
    if (until === null && seconds === minutes * 60) reset(preferred);
    // Only apply a changed preference to an idle clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preferred]);
  useEffect(() => {
    if (until === null) return;
    const tick = () => {
      const left = remainingSeconds(until, Date.now());
      setSeconds(left);
      if (!left) setUntil(null);
    };
    const id = window.setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [until]);

  return (
    <div className="ml-auto flex min-w-0 items-center gap-1">
      <select aria-label="Focus duration" disabled={until !== null} value={minutes}
        className="min-w-0 rounded-lg border bg-card px-1 py-2 text-xs"
        onChange={e => reset(Number(e.target.value))}>
        {Array.from(new Set([5, 15, 25, 45, preferred, minutes])).sort((a,b) => a - b).map(m => <option key={m} value={m}>{m} min</option>)}
      </select>
      <Button size="sm" variant="soft" className="gap-1 px-2 tabular-nums"
        onClick={() => {
          if (until !== null) {
            setSeconds(remainingSeconds(until, Date.now()));
            setUntil(null);
          } else {
            const duration = seconds || minutes * 60;
            setSeconds(duration);
            setUntil(Date.now() + duration * 1000);
          }
        }}>
        <span role="timer">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
        {until !== null ? "Pause" : seconds === 0 ? "Again" : seconds === minutes * 60 ? "Focus" : "Resume"}
      </Button>
      {seconds !== minutes * 60 && <button className="px-1 py-2 text-sm" aria-label="Reset timer" onClick={() => reset(minutes)}>↺</button>}
      <span role="status" className="sr-only">{seconds === 0 ? "Focus session complete" : ""}</span>
    </div>
  );
}
