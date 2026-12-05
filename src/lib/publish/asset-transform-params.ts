import { ALLOWED_IMAGE_WIDTHS } from "@/lib/publish/image-widths";

const ALLOWED = new Set<number>(ALLOWED_IMAGE_WIDTHS);
const REQUIRED_QUALITY = 75;

export type AssetTransformParams =
  | { ok: true; width: number; quality: number }
  | { ok: true; width: null; quality: null }
  | { ok: false };

/** Strict query validation for /api/assets resize requests. */
export function parseAssetTransformParams(
  searchParams: URLSearchParams,
): AssetTransformParams {
  for (const key of searchParams.keys()) {
    if (key !== "w" && key !== "q") return { ok: false };
  }
  const wRaw = searchParams.get("w");
  const qRaw = searchParams.get("q");
  if (wRaw === null && qRaw === null) {
    return { ok: true, width: null, quality: null };
  }
  if (wRaw === null || qRaw === null) return { ok: false };
  const width = Number(wRaw);
  if (!Number.isInteger(width) || !ALLOWED.has(width)) return { ok: false };
  if (qRaw !== String(REQUIRED_QUALITY)) return { ok: false };
  return { ok: true, width, quality: REQUIRED_QUALITY };
}

export function assetTransformBadRequestHeaders(): Record<string, string> {
  return { "Cache-Control": "private, no-store" };
}

export function liveSrcsetWidths(assetWidth: number): number[] {
  const cap = Math.min(assetWidth, 1920);
  return ALLOWED_IMAGE_WIDTHS.filter((w) => w <= cap);
}
