import type { SiteSnapshot } from "@/lib/publish/types";

/** Accepts new `v` snapshots and seed stubs using `version`. */
export function parseSiteSnapshot(
  value: unknown,
  context?: { slug?: string; id?: string },
): SiteSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const version = row.v ?? row.version;
  if (version !== 1) return null;
  const slug = typeof row.slug === "string" ? row.slug : context?.slug;
  const siteId = typeof row.siteId === "string" ? row.siteId : context?.id;
  if (!slug && !siteId) return null;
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
    siteId: siteId ?? "",
    slug: slug ?? "",
    name: String(row.name ?? slug ?? "Site"),
    publishedAt: String(row.publishedAt ?? new Date(0).toISOString()),
    seo: seo as SiteSnapshot["seo"],
    pages: pages as SiteSnapshot["pages"],
    siteWide: siteWide as SiteSnapshot["siteWide"],
    fonts: Array.isArray(row.fonts)
      ? (row.fonts as SiteSnapshot["fonts"])
      : ["Inter"],
    ...(typeof row.draftRevision === "number"
      ? { draftRevision: row.draftRevision }
      : {}),
    ...(row.formSettings && typeof row.formSettings === "object"
      ? { formSettings: row.formSettings as SiteSnapshot["formSettings"] }
      : {}),
  };
}
