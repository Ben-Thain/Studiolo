/**
 * Live-site images load through /api/assets with on-the-fly resize, not /_next/image.
 */
export function liveAssetLoader({
  src,
  width,
  quality,
}: {
  src: string;
  width: number;
  quality?: number;
}): string {
  if (!src.startsWith("/api/assets/")) return src;
  const q = quality ?? 75;
  return `${src}?w=${width}&q=${q}`;
}
