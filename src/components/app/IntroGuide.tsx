import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { INTRO_STEPS, RESTART_INTRO_EVENT, hasSeenIntro, markIntroSeen } from "@/lib/intro";
import { Button } from "@/components/ui/button";

const CARD_WIDTH = 340;
const CARD_HEIGHT = 250;

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Box of the sidebar entry for this step, or null when it is not on screen
 * (phone layouts keep the sidebar closed), so the card centres itself instead.
 */
function readTarget(tour: string): Rect | null {
  const el = document.querySelector<HTMLElement>(`[data-tour="${tour}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return null;
  if (r.right < 8 || r.left > window.innerWidth - 8) return null;
  if (r.bottom < 8 || r.top > window.innerHeight - 8) return null;
  return { top: r.top, left: r.left, width: r.width, height: r.height };
}

/** Five-step tour of the app, shown once to a new student or guest. */
export function IntroGuide() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hasSeenIntro()) setOpen(true);
  }, []);

  useEffect(() => {
    const onRestart = () => {
      setStep(0);
      setOpen(true);
    };
    window.addEventListener(RESTART_INTRO_EVENT, onRestart);
    return () => window.removeEventListener(RESTART_INTRO_EVENT, onRestart);
  }, []);

  const finish = useCallback(() => {
    markIntroSeen();
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const stepDef = INTRO_STEPS[step];
    if (!stepDef) return;
    const measure = () => setRect(readTarget(stepDef.tour));
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    cardRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, step, finish]);

  const current = INTRO_STEPS[step];
  if (!open || !current) return null;

  const last = step === INTRO_STEPS.length - 1;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(CARD_WIDTH, vw - 32);

  let cardStyle: CSSProperties;
  if (rect) {
    const right = rect.left + rect.width;
    const left =
      vw - right > w + 32 ? right + 16 : Math.max(16, rect.left - w - 16);
    const centre = rect.top + rect.height / 2;
    // 180 keeps the card clear of the page header and the heading under it.
    const top = Math.min(
      Math.max(centre - CARD_HEIGHT / 2, 180),
      Math.max(180, vh - CARD_HEIGHT - 16),
    );
    cardStyle = { position: "fixed", left, top, width: w };
  } else {
    cardStyle = {
      position: "fixed",
      left: "50%",
      top: "50%",
      transform: "translate(-50%, -50%)",
      width: w,
    };
  }

  return (
    <>
      {rect ? (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[100] rounded-xl transition-all duration-300"
          style={{
            top: rect.top - 6,
            left: rect.left - 6,
            width: rect.width + 12,
            height: rect.height + 12,
            outline: "2px solid var(--primary)",
            outlineOffset: "3px",
            boxShadow: "0 0 0 9999px var(--overlay)",
          }}
        />
      ) : (
        <div aria-hidden className="fixed inset-0 z-[99] bg-overlay" />
      )}

      <div
        ref={cardRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Intro guide, step ${step + 1} of ${INTRO_STEPS.length}: ${current.title}`}
        tabIndex={-1}
        className="fixed z-[101] max-h-[80vh] overflow-auto rounded-2xl border bg-card p-5 shadow-card outline-none"
        style={cardStyle}
      >
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Step {step + 1} of {INTRO_STEPS.length}
        </p>
        <h2 className="mt-1 font-display text-lg font-semibold tracking-tight text-foreground">
          {current.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{current.body}</p>

        <div className="mt-5 flex items-center gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={finish}>
            Skip
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              Back
            </Button>
            <Button
              type="button"
              variant="hero"
              size="sm"
              onClick={() => (last ? finish() : setStep((s) => s + 1))}
            >
              {last ? "Finish" : "Next"}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
