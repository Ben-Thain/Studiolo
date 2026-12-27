export const MOBILE_ISLAND_SWIPE_COLLAPSE_PX = 36;
export const MOBILE_ISLAND_RUBBER_BAND_MAX_UP_PX = 24;

/** Expanded island drag: downward swipe tracks 1:1; upward pull is rubber-banded. */
export function mobileIslandRubberBandOffset(deltaY: number): number {
  if (deltaY >= 0) return deltaY;
  return Math.max(deltaY * 0.22, -MOBILE_ISLAND_RUBBER_BAND_MAX_UP_PX);
}

export function shouldCollapseMobileIslandSwipe(
  deltaY: number,
  velocityY: number,
): boolean {
  if (deltaY >= MOBILE_ISLAND_SWIPE_COLLAPSE_PX) return true;
  return velocityY > 1.2 && deltaY >= 18;
}