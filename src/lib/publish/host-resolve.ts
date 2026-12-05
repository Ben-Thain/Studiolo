import "server-only";

import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseSiteSnapshot } from "@/lib/publish/parse-snapshot";
import type { ResolvedHost } from "@/lib/publish/types";

async function resolveHostRaw(host: string): Promise<ResolvedHost | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("resolve_host", { h: host });
  if (error || !data?.length) return null;
  const row = data[0];
  return {
    siteId: row.site_id,
    slug: row.slug,
    passwordEnabled: row.password_enabled,
    gateVersion: row.gate_version,
    canonicalHost: row.canonical_host,
  };
}

export function resolveHostCached(host: string): Promise<ResolvedHost | null> {
  const key = host.trim().toLowerCase();
  return unstable_cache(() => resolveHostRaw(key), ["resolve-host", key], {
    revalidate: 30,
    tags: [`host:${key}`],
  })();
}

export async function loadLiveSnapshot(siteId: string) {
  const admin = createAdminClient();
  const { data: site, error } = await admin
    .from("sites")
    .select("live_publish_id")
    .eq("id", siteId)
    .is("deleted_at", null)
    .maybeSingle();
  if (error || !site?.live_publish_id) return null;
  const publish = await admin
    .from("site_publishes")
    .select("id, snapshot")
    .eq("id", site.live_publish_id)
    .maybeSingle();
  if (publish.error || !publish.data) return null;
  const snapshot = parseSiteSnapshot(publish.data.snapshot);
  if (!snapshot) return null;
  return {
    publishId: publish.data.id as string,
    snapshot,
  };
}
