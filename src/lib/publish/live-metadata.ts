import type { LiveSite } from "@/lib/publish/live-site";

export function liveBasePath(
  onAppHost: boolean,
  tenant: boolean,
  slug: string,
): string {
  if (onAppHost) return `/s/${slug}`;
  return tenant ? "" : `/s/${slug}`;
}

/** Root-relative paths so browsers resolve icons/OG on /s/<slug> without a trailing slash. */
function metaAssetPath(
  basePath: string,
  segment: string,
  query: string,
): string {
  if (basePath === "") return `/${segment}?${query}`;
  const base = basePath.endsWith("/") ? basePath.slice(0, -1) : basePath;
  return `${base}/${segment}?${query}`;
}

export function generatedIconPath(
  basePath: string,
  _slug: string,
  publishId: string,
  size?: number,
) {
  const params = new URLSearchParams({ v: publishId });
  if (size) params.set("size", String(size));
  return metaAssetPath(basePath, "icon", params.toString());
}

export function generatedOgPath(
  basePath: string,
  _slug: string,
  publishId: string,
) {
  const params = new URLSearchParams({ v: publishId });
  return metaAssetPath(basePath, "opengraph-image", params.toString());
}

export function canonicalHostForLive(
  live: LiveSite,
  resolvedSlug: string | null,
  resolvedCanonical: string | null,
): string | null {
  if (resolvedSlug === live.slug && resolvedCanonical) return resolvedCanonical;
  return live.canonicalHost;
}
