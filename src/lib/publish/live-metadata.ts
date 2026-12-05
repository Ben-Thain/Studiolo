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
  slug: string,
  publishId: string,
  size?: number,
) {
  const root = basePath === "" ? "" : basePath || `/s/${slug}`;
  const params = new URLSearchParams({ v: publishId });
  if (size) params.set("size", String(size));
  return `${root}/icon?${params}`;
}

export function generatedOgPath(
  basePath: string,
  slug: string,
  publishId: string,
) {
  const root = basePath === "" ? "" : basePath || `/s/${slug}`;
  return `${root}/opengraph-image?v=${publishId}`;
}

export function canonicalHostForLive(
  live: LiveSite,
  resolvedSlug: string | null,
  resolvedCanonical: string | null,
): string | null {
  if (resolvedSlug === live.slug && resolvedCanonical) return resolvedCanonical;
  return live.canonicalHost;
}
