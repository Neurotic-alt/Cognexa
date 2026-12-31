/** Stops pinch zoom and two-finger gestures on phones. Returns a cleanup function. */
export function lockZoom(): () => void {
  if (typeof document === "undefined") return () => {};
  const block = (e: Event) => e.preventDefault();
  const blockMultiTouch = (e: TouchEvent) => {
    if (e.touches.length > 1) e.preventDefault();
  };
  document.addEventListener("gesturestart", block);
  document.addEventListener("gesturechange", block);
  document.addEventListener("gestureend", block);
  document.addEventListener("touchstart", blockMultiTouch, { passive: false });
  document.addEventListener("touchmove", blockMultiTouch, { passive: false });
  return () => {
    document.removeEventListener("gesturestart", block);
    document.removeEventListener("gesturechange", block);
    document.removeEventListener("gestureend", block);
    document.removeEventListener("touchstart", blockMultiTouch);
    document.removeEventListener("touchmove", blockMultiTouch);
  };
}
