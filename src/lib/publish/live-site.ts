import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { parseSiteSnapshot } from "@/lib/publish/parse-snapshot";
import type { SiteSnapshot } from "@/lib/publish/types";

export type LiveSite = {
  siteId: string;
  slug: string;
  publishId: string;
  passwordEnabled: boolean;
  gateVersion: number;
  canonicalHost: string | null;
  snapshot: SiteSnapshot;
};

async function loadLiveBySlugRaw(slug: string): Promise<LiveSite | null> {
  const admin = createAdminClient();
  const { data: site, error } = await admin
    .from("sites")
    .select("id, slug, live_publish_id, password_enabled, gate_version")
    .eq("slug", slug)
    .is("deleted_at", null)
    .not("live_publish_id", "is", null)
    .maybeSingle();
  if (error || !site?.live_publish_id) return null;

  const publish = await admin
    .from("site_publishes")
    .select("id, snapshot")
    .eq("id", site.live_publish_id)
    .maybeSingle();
  if (publish.error || !publish.data) return null;
  const snapshot = parseSiteSnapshot(publish.data.snapshot, {
    slug: site.slug,
    id: site.id,
  });
  if (!snapshot) return null;

  const { data: domain } = await admin
    .from("domains")
    .select("hostname")
    .eq("site_id", site.id)
    .eq("status", "connected")
    .maybeSingle();

  return {
    siteId: site.id,
    slug: site.slug,
    publishId: publish.data.id,
    passwordEnabled: site.password_enabled,
    gateVersion: site.gate_version,
    canonicalHost: domain?.hostname ?? null,
    snapshot,
  };
}

/**
 * Read on every request. A 60s cache kept serving the previous publish, the
 * unpublished site, or the unlocked pages on the very next visit. Tag
 * invalidation still runs for anything else keyed by these tags.
 */
export function getLiveSiteBySlug(slug: string): Promise<LiveSite | null> {
  return loadLiveBySlugRaw(slug.trim().toLowerCase());
}
