const PUBLIC_CACHE = "public, max-age=31536000, immutable";
const PRIVATE_CACHE = "private, no-store";

/** Headers for a live published asset. The tag lets unpublish purge it. */
export function publishedAssetHeaders(siteId: string): Record<string, string> {
  return {
    "Cache-Control": PUBLIC_CACHE,
    "Vercel-Cache-Tag": `site:${siteId}`,
  };
}

/** 403 and 404 must not be stored by a shared cache. */
export function blockedAssetHeaders(): Record<string, string> {
  return { "Cache-Control": PRIVATE_CACHE };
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
