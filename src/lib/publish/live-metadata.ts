import type { LiveSite } from "@/lib/publish/live-site";

export function liveBasePath(
  onAppHost: boolean,
  tenant: boolean,
  slug: string,
): string {
  if (onAppHost) return `/s/${slug}`;
  return tenant ? "" : `/s/${slug}`;
}

export function generatedIconPath(
  basePath: string,
  _slug: string,
  publishId: string,
  size?: number,
) {
  const params = new URLSearchParams({ v: publishId });
  if (size) params.set("size", String(size));
  const suffix = `icon?${params}`;
  return basePath === "" ? `/${suffix}` : `${basePath}/${suffix}`;
}

export function generatedOgPath(
  basePath: string,
  _slug: string,
  publishId: string,
) {
  const suffix = `opengraph-image?v=${publishId}`;
  return basePath === "" ? `/${suffix}` : `${basePath}/${suffix}`;
}

export function canonicalHostForLive(
  live: LiveSite,
  resolvedSlug: string | null,
  resolvedCanonical: string | null,
): string | null {
  if (resolvedSlug === live.slug && resolvedCanonical) return resolvedCanonical;
  return live.canonicalHost;
}
