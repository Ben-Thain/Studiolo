function normalizeOptimizerSrc(src: string): string | null {
  let decoded = src;
  try {
    for (let i = 0; i < 3; i++) {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    }
  } catch {
    return null;
  }
  return decoded.replaceAll("\\", "/");
}

/** Reject /_next/image sources that could reach published asset or live routes. */
export function rejectsNextImageSource(src: string, origin: string): boolean {
  const normalized = normalizeOptimizerSrc(src);
  if (!normalized?.trim()) return true;
  if (/^[a-z][a-z0-9+.-]*:/i.test(normalized)) return true;
  try {
    const parsed = new URL(normalized, origin);
    const base = new URL(origin);
    if (parsed.origin !== base.origin) return true;
    const path = parsed.pathname;
    return path.startsWith("/api/") || path.startsWith("/s/");
  } catch {
    return true;
  }
}
