import "server-only";

import { unstable_cache } from "next/cache";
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
 * Tag-cached snapshot read. invalidateSiteCaches expires `site-slug:<slug>`
 * with `{ expire: 0 }`, so the next request after publish, unpublish,
 * password or delete loads again. A hit does no database work.
 * Page views run only on that miss: a CDN hit does not reach this function.
 */
export function getLiveSiteBySlug(slug: string): Promise<LiveSite | null> {
  const key = slug.trim().toLowerCase();
  return unstable_cache(() => loadLiveBySlugRaw(key), ["live-site", key], {
    revalidate: 3600,
    tags: [`site-slug:${key}`],
  })();
}
