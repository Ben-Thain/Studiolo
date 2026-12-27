export type VisualViewportLike = {
  height: number;
  offsetTop: number;
};

/** Pixels of layout viewport covered by the virtual keyboard (0 when closed). */
export function visualViewportKeyboardLiftPx(
  layoutInnerHeight: number,
  viewport: VisualViewportLike | null | undefined,
): number {
  if (!viewport || layoutInnerHeight <= 0) return 0;
  const visibleBottom = viewport.offsetTop + viewport.height;
  return Math.max(0, layoutInnerHeight - visibleBottom);
}

export function mobileIslandBottomWithKeyboard(
  baseBottomCss: string,
  keyboardLiftPx: number,
  clearancePx = 12,
): string {
  if (keyboardLiftPx <= 0) return baseBottomCss;
  return `calc(${baseBottomCss} + ${keyboardLiftPx + clearancePx}px)`;
}