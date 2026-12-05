import "server-only";

import type { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "site-assets";
const KEEP = 10;

type Admin = ReturnType<typeof createAdminClient>;

/** Delete the copied files for one publish. Storage has no real folders. */
export async function removePublishStorage(
  admin: Admin,
  siteId: string,
  publishId: string,
): Promise<void> {
  const bucket = admin.storage.from(BUCKET);
  const prefix = `${siteId}/published/${publishId}`;
  const listed = await bucket.list(prefix, { limit: 1000 });
  if (listed.data?.length) {
    await bucket.remove(listed.data.map((file) => `${prefix}/${file.name}`));
  }
}

export async function pruneOldPublishes(
  admin: Admin,
  siteId: string,
  livePublishId: string,
): Promise<void> {
  const { data, error } = await admin
    .from("site_publishes")
    .select("id")
    .eq("site_id", siteId)
    .order("created_at", { ascending: false });
  if (error || !data) return;
  const stale = data.slice(KEEP).filter((row) => row.id !== livePublishId);
  for (const row of stale) {
    await removePublishStorage(admin, siteId, row.id);
    await admin.from("site_publishes").delete().eq("id", row.id);
  }
}
