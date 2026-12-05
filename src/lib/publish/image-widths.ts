/** Matches next.config default deviceSizes ∪ imageSizes. */
export const ALLOWED_IMAGE_WIDTHS = [
  16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048,
  3840,
] as const;

const ALLOWED = new Set<number>(ALLOWED_IMAGE_WIDTHS);

export function allowedImageWidth(requested: number): number {
  if (!Number.isFinite(requested) || requested <= 0) return 400;
  if (ALLOWED.has(requested)) return requested;
  let best = 400;
  for (const w of ALLOWED_IMAGE_WIDTHS) {
    if (w <= requested) best = w;
    else break;
  }
  return best;
}
