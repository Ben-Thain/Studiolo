const BROWSER_CACHE = "public, max-age=3600";
const CDN_CACHE = "public, max-age=31536000, immutable";
const PRIVATE_CACHE = "private, no-store";

/**
 * Browsers keep a published image for an hour. The CDN keeps it for a year
 * and drops it when the site tag is purged.
 */
export function publishedAssetHeaders(siteId: string): Record<string, string> {
  return {
    "Cache-Control": BROWSER_CACHE,
    "CDN-Cache-Control": CDN_CACHE,
    "Vercel-Cache-Tag": `site:${siteId}`,
  };
}

/** OG and letter icons are keyed by publish id and purged with the site tag. */
export function publishedMetaAssetHeaders(
  siteId: string,
): Record<string, string> {
  const immutable = "public, max-age=31536000, immutable";
  return {
    "Cache-Control": immutable,
    "CDN-Cache-Control": immutable,
    "Vercel-Cache-Tag": `site:${siteId}`,
  };
}

/** 403 and 404 must not be stored by a shared cache. */
export function blockedAssetHeaders(): Record<string, string> {
  return { "Cache-Control": PRIVATE_CACHE };
}

/** Unlocked visitor on a password-protected site: no shared CDN tag. */
export function privatePublishedAssetHeaders(): Record<string, string> {
  return { "Cache-Control": PRIVATE_CACHE, Vary: "Cookie" };
}

/** Protected-site icon/OG: never shared or tagged. */
export function privateMetaAssetHeaders(): Record<string, string> {
  return { "Cache-Control": PRIVATE_CACHE, Vary: "Cookie" };
}

/**
 * App hosts can serve any live publish. A tenant or custom host can serve
 * only the publish that belongs to the site resolved for that host.
 */
export function assetHostMatches(input: {
  tenantHost: boolean;
  resolvedSiteId: string | null;
  publishSiteId: string;
}): boolean {
  if (!input.tenantHost) return true;
  return input.resolvedSiteId === input.publishSiteId;
}
