import type { SiteSnapshot } from "@/lib/publish/types";

/** Accepts new `v` snapshots and seed stubs using `version`. */
export function parseSiteSnapshot(value: unknown): SiteSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const version = row.v ?? row.version;
  if (version !== 1) return null;
  if (typeof row.slug !== "string" && typeof row.siteId !== "string") {
    return null;
  }
  const pages = Array.isArray(row.pages) ? row.pages : [];
  const siteWide =
    row.siteWide && typeof row.siteWide === "object"
      ? row.siteWide
      : { sections: [], elements: [] };
  const seo =
    row.seo && typeof row.seo === "object"
      ? row.seo
      : { title: String(row.name ?? row.slug ?? "Site"), description: "" };
  return {
    v: 1,
    siteId: String(row.siteId ?? ""),
    slug: String(row.slug ?? ""),
    name: String(row.name ?? row.slug ?? "Site"),
    publishedAt: String(row.publishedAt ?? new Date(0).toISOString()),
    seo: seo as SiteSnapshot["seo"],
    pages: pages as SiteSnapshot["pages"],
    siteWide: siteWide as SiteSnapshot["siteWide"],
    fonts: Array.isArray(row.fonts)
      ? (row.fonts as SiteSnapshot["fonts"])
      : ["Inter"],
  };
}
