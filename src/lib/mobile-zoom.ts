/**
 * Stops pinch zoom on phones without slowing normal scrolling.
 * - iPhone Safari: blocks its gesture events.
 * - Android Chrome: blocks touchmove only while two or more fingers are down.
 * - One-finger scrolls never run a blocking listener.
 * Returns a cleanup function.
 */
export function lockZoom(): () => void {
  if (typeof document === "undefined") return () => {};
  const blockGesture = (e: Event) => e.preventDefault();
  let pinching = false;
  const blockPinchMove = (e: TouchEvent) => {
    if (e.touches.length > 1) e.preventDefault();
  };
  const addMoveBlock = () => {
    if (pinching) return;
    pinching = true;
    document.addEventListener("touchmove", blockPinchMove, { passive: false });
  };
  const removeMoveBlock = () => {
    if (!pinching) return;
    pinching = false;
    document.removeEventListener("touchmove", blockPinchMove);
  };
  const onStart = (e: TouchEvent) => {
    if (e.touches.length > 1) addMoveBlock();
  };
  const onEnd = (e: TouchEvent) => {
    if (e.touches.length < 2) removeMoveBlock();
  };
  document.addEventListener("gesturestart", blockGesture);
  document.addEventListener("gesturechange", blockGesture);
  document.addEventListener("gestureend", blockGesture);
  document.addEventListener("touchstart", onStart, { passive: true });
  document.addEventListener("touchend", onEnd, { passive: true });
  document.addEventListener("touchcancel", onEnd, { passive: true });
  return () => {
    removeMoveBlock();
    document.removeEventListener("gesturestart", blockGesture);
    document.removeEventListener("gesturechange", blockGesture);
    document.removeEventListener("gestureend", blockGesture);
    document.removeEventListener("touchstart", onStart);
    document.removeEventListener("touchend", onEnd);
    document.removeEventListener("touchcancel", onEnd);
  };
}
