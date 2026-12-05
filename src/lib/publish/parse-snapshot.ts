import type { SiteSnapshot } from "@/lib/publish/types";

/** Accepts new `v` snapshots and seed stubs using `version`. */
export function parseSiteSnapshot(value: unknown): SiteSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const version = row.v ?? row.version;
  if (version !== 1) return null;
  if (
    typeof row.siteId !== "string" ||
    typeof row.slug !== "string" ||
    typeof row.name !== "string" ||
    typeof row.publishedAt !== "string" ||
    !row.seo ||
    !Array.isArray(row.pages) ||
    !row.siteWide
  ) {
    return null;
  }
  return row as SiteSnapshot;
}