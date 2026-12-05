import type { LiveSite } from "@/lib/publish/live-site";

export function liveBasePath(
  onAppHost: boolean,
  tenant: boolean,
  slug: string,
): string {
  if (onAppHost) return `/s/${slug}`;
  return tenant ? "" : `/s/${slug}`;
}

function metaRelativePath(
  basePath: string,
  segment: string,
  query: string,
): string {
  if (basePath === "") return `/${segment}?${query}`;
  return `${segment}?${query}`;
}

export function generatedIconPath(
  basePath: string,
  _slug: string,
  publishId: string,
  size?: number,
) {
  const params = new URLSearchParams({ v: publishId });
  if (size) params.set("size", String(size));
  return metaRelativePath(basePath, "icon", params.toString());
}

export function generatedOgPath(
  basePath: string,
  _slug: string,
  publishId: string,
) {
  const params = new URLSearchParams({ v: publishId });
  return metaRelativePath(basePath, "opengraph-image", params.toString());
}

export function canonicalHostForLive(
  live: LiveSite,
  resolvedSlug: string | null,
  resolvedCanonical: string | null,
): string | null {
  if (resolvedSlug === live.slug && resolvedCanonical) return resolvedCanonical;
  return live.canonicalHost;
}
