import { describe, expect, it } from "vitest";
import { lockZoom } from "./mobile-zoom";

function touch(type: string, fingers: number): Event {
  const e = new Event(type, { cancelable: true, bubbles: true });
  Object.defineProperty(e, "touches", { value: Array.from({ length: fingers }, () => ({})) });
  return e;
}

describe("lockZoom", () => {
  it("does not block a one-finger scroll", () => {
    const unlock = lockZoom();
    const start = touch("touchstart", 1);
    document.dispatchEvent(start);
    const move = touch("touchmove", 1);
    document.dispatchEvent(move);
    expect(start.defaultPrevented).toBe(false);
    expect(move.defaultPrevented).toBe(false);
    unlock();
  });

  it("blocks a two-finger pinch until fingers lift", () => {
    const unlock = lockZoom();
    document.dispatchEvent(touch("touchstart", 2));
    const move = touch("touchmove", 2);
    document.dispatchEvent(move);
    expect(move.defaultPrevented).toBe(true);
    document.dispatchEvent(touch("touchend", 1));
    const scroll = touch("touchmove", 1);
    document.dispatchEvent(scroll);
    expect(scroll.defaultPrevented).toBe(false);
    unlock();
  });

  it("blocks iPhone Safari gesture events", () => {
    const unlock = lockZoom();
    const gesture = touch("gesturestart", 2);
    document.dispatchEvent(gesture);
    expect(gesture.defaultPrevented).toBe(true);
    unlock();
  });

  it("stops blocking after cleanup", () => {
    const unlock = lockZoom();
    unlock();
    document.dispatchEvent(touch("touchstart", 2));
    const move = touch("touchmove", 2);
    document.dispatchEvent(move);
    const gesture = touch("gesturestart", 2);
    document.dispatchEvent(gesture);
    expect(move.defaultPrevented).toBe(false);
    expect(gesture.defaultPrevented).toBe(false);
  });
});
