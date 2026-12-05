import "server-only";

import type { EditorDoc } from "@/editor/types";
import { publishAssetUrl } from "@/lib/publish/asset-url";
import { assembleSnapshot } from "@/lib/publish/assemble-snapshot";
import type { SiteSnapshot, SnapshotAsset } from "@/lib/publish/types";
import type { SiteDraftMeta } from "@/lib/publish/load-draft";
import type { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "site-assets";

type Admin = ReturnType<typeof createAdminClient>;

function assetIdsInContent(content: Record<string, unknown>): string[] {
  const id = content.assetId;
  return typeof id === "string" && id.length > 0 ? [id] : [];
}

function collectAssetIds(
  doc: EditorDoc,
  ogAssetId: string | null,
  faviconAssetId: string | null,
): Set<string> {
  const ids = new Set<string>();
  for (const element of doc.elements) {
    for (const id of assetIdsInContent(element.content)) ids.add(id);
  }
  if (ogAssetId) ids.add(ogAssetId);
  if (faviconAssetId) ids.add(faviconAssetId);
  return ids;
}

async function copyPublishAssets(
  admin: Admin,
  siteId: string,
  publishId: string,
  doc: EditorDoc,
  assetIds: Set<string>,
): Promise<Map<string, SnapshotAsset>> {
  const bucket = admin.storage.from(BUCKET);
  const map = new Map<string, SnapshotAsset>();
  const rows = await admin
    .from("assets")
    .select("id, path, width, height, blur_data_url")
    .eq("site_id", siteId)
    .in("id", [...assetIds]);
  if (rows.error) throw new Error("Could not publish assets.");
  for (const row of rows.data ?? []) {
    const ext = row.path.includes(".")
      ? row.path.slice(row.path.lastIndexOf("."))
      : ".webp";
    const dest = `${siteId}/published/${publishId}/${row.id}${ext}`;
    const { error } = await bucket.copy(row.path, dest);
    if (error) throw new Error("Could not publish assets.");
    map.set(row.id, {
      url: publishAssetUrl(publishId, row.id),
      width: row.width,
      height: row.height,
      blurDataUrl: row.blur_data_url,
    });
  }
  return map;
}

export async function buildAndStoreSnapshot(
  admin: Admin,
  site: SiteDraftMeta,
  doc: EditorDoc,
  publishId: string,
  publishedAt: string,
): Promise<SiteSnapshot> {
  const assetIds = collectAssetIds(doc, site.ogAssetId, site.faviconAssetId);
  const assetMap = await copyPublishAssets(
    admin,
    site.id,
    publishId,
    doc,
    assetIds,
  );

  return assembleSnapshot({
    site,
    doc,
    assetMap,
    publishedAt,
  });
}
