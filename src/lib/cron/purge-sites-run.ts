import "server-only";

import { shouldHardPurgeSite } from "@/lib/cron/purge-sites-logic";
import { detachSiteDomain, invalidateSiteCaches } from "@/lib/sites/hooks";
import { removeSiteStorage } from "@/lib/storage/site-assets";
import type { createAdminClient } from "@/lib/supabase/admin";

const BATCH = 100;

type Admin = ReturnType<typeof createAdminClient>;

export async function runPurgeSites(admin: Admin): Promise<{
  purged: number;
  scanned: number;
}> {
  const now = new Date();
  const thirtyDaysAgo = new Date(
    now.getTime() - 30 * 24 * 60 * 60 * 1000,
  ).toISOString();

  const { data: rows, error } = await admin
    .from("sites")
    .select("id, deleted_at, purge_after")
    .not("deleted_at", "is", null)
    .lt("purge_after", now.toISOString())
    .lt("deleted_at", thirtyDaysAgo)
    .order("purge_after", { ascending: true })
    .limit(BATCH);

  if (error) throw error;
  const candidates = (rows ?? []).filter((row) =>
    shouldHardPurgeSite(row, now),
  );
  let purged = 0;
  for (const site of candidates) {
    try {
      await detachSiteDomain(site.id);
      await invalidateSiteCaches(site.id);
      await removeSiteStorage(admin, site.id);
      const { error: deleteError } = await admin
        .from("sites")
        .delete()
        .eq("id", site.id);
      if (deleteError) throw deleteError;
      purged += 1;
    } catch (error) {
      console.error("[cron/purge-sites] purge failed", {
        siteId: site.id,
        step: "purge",
        error,
      });
    }
  }
  return { purged, scanned: candidates.length };
}