import "server-only";

import { removePublishStorage } from "@/lib/publish/prune";
import { removeSiteStorage } from "@/lib/storage/site-assets";
import type { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "site-assets";
const ORPHAN_MS = 60 * 60 * 1000;
const RATE_LIMIT_MS = 2 * 24 * 60 * 60 * 1000;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Admin = ReturnType<typeof createAdminClient>;

export async function runStorageCleanup(admin: Admin): Promise<{
  rateLimits: number;
  orphanObjects: number;
  orphanFolders: number;
  publishFolders: number;
}> {
  const now = Date.now();
  const orphanCutoff = new Date(now - ORPHAN_MS);
  let rateLimits = 0;
  let orphanObjects = 0;
  let orphanFolders = 0;
  let publishFolders = 0;

  const rateCutoff = new Date(now - RATE_LIMIT_MS).toISOString();
  const { count, error: rateError } = await admin
    .from("rate_limits")
    .delete({ count: "exact" })
    .lt("window_start", rateCutoff);
  if (!rateError) rateLimits = count ?? 0;

  const bucket = admin.storage.from(BUCKET);
  const { data: topLevel, error: listError } = await bucket.list("", {
    limit: 1000,
  });
  if (listError) {
    return { rateLimits, orphanObjects, orphanFolders, publishFolders };
  }

  const siteFolders = (topLevel ?? []).filter(
    (entry) => entry.id === null && UUID_RE.test(entry.name),
  );
  const siteIds = siteFolders.map((entry) => entry.name);
  const live = new Set<string>();
  if (siteIds.length) {
    const { data: existing } = await admin
      .from("sites")
      .select("id")
      .in("id", siteIds);
    for (const row of existing ?? []) live.add(row.id);
  }

  const { data: publishRows } = await admin
    .from("site_publishes")
    .select("id, site_id");
  const publishIds = new Set((publishRows ?? []).map((row) => row.id));

  for (const folder of siteFolders) {
    const siteId = folder.name;
    const folderTime = fileUpdatedAt(folder);
    if (!live.has(siteId)) {
      if (folderTime && folderTime.getTime() > orphanCutoff.getTime()) continue;
      await removeSiteStorage(admin, siteId);
      orphanFolders += 1;
      continue;
    }

    const draftPrefix = `${siteId}/draft`;
    const { data: draftFiles } = await bucket.list(draftPrefix, {
      limit: 1000,
    });
    for (const file of draftFiles ?? []) {
      if (file.id === null) continue;
      const created = fileCreatedAt(file);
      if (created && created.getTime() > orphanCutoff.getTime()) continue;
      const path = `${draftPrefix}/${file.name}`;
      const assetId = file.name.replace(/\.[^.]+$/, "");
      const { data: assetRow } = await admin
        .from("assets")
        .select("id")
        .eq("site_id", siteId)
        .eq("id", assetId)
        .maybeSingle();
      if (!assetRow) {
        await bucket.remove([path]);
        orphanObjects += 1;
      }
    }

    const { data: publishedDirs } = await bucket.list(`${siteId}/published`, {
      limit: 1000,
    });
    for (const dir of publishedDirs ?? []) {
      if (dir.id !== null) continue;
      if (publishIds.has(dir.name)) continue;
      await removePublishStorage(admin, siteId, dir.name);
      publishFolders += 1;
    }
  }

  return { rateLimits, orphanObjects, orphanFolders, publishFolders };
}

function fileCreatedAt(entry: {
  updated_at?: string | null;
  created_at?: string | null;
}): Date | null {
  const raw = entry.created_at ?? entry.updated_at;
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

function fileUpdatedAt(entry: {
  updated_at?: string | null;
  created_at?: string | null;
}): Date | null {
  const raw = entry.updated_at ?? entry.created_at;
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}