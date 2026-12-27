export const MOBILE_ISLAND_SWIPE_COLLAPSE_PX = 36;

/** Downward drag on expanded island — damped upward pull uses elastic factor. */
export function mobileIslandRubberBandOffset(deltaY: number): number {
  if (deltaY <= 0) return deltaY;
  return deltaY * 0.22;
}

export function shouldCollapseMobileIslandSwipe(
  deltaY: number,
  velocityY: number,
): boolean {
  if (deltaY >= MOBILE_ISLAND_SWIPE_COLLAPSE_PX) return true;
  return velocityY > 1.2 && deltaY >= 18;
}