"use server";

import { canonicalAddress, addressUrl } from "@/lib/addresses";
import { requireUser } from "@/lib/auth/session";
import { buildAndStoreSnapshot } from "@/lib/publish/build-snapshot";
import { loadDraftForPublish } from "@/lib/publish/load-draft";
import { pruneOldPublishes } from "@/lib/publish/prune";
import { PUBLISH_COPY, SITES_COPY } from "@/lib/sites/copy";
import { invalidateSiteCaches } from "@/lib/sites/hooks";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";

export type PublishResult =
  | { ok: true; url: string; address: string }
  | { ok: false; error: string; saveError?: boolean };

export type UnpublishResult = { ok: true } | { ok: false; error: string };

async function assertOwner(siteId: string) {
  await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("sites")
    .select("id")
    .eq("id", siteId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!data) throw new Error(SITES_COPY.siteGone);
}

export async function publishSite(siteId: string): Promise<PublishResult> {
  try {
    await assertOwner(siteId);
    const user = await requireUser();
    const admin = createAdminClient();
    const since = new Date(Date.now() - 2000).toISOString();
    const liveNow = await admin
      .from("sites")
      .select("live_publish_id, slug")
      .eq("id", siteId)
      .single();
    const recent = await admin
      .from("site_publishes")
      .select("id")
      .eq("site_id", siteId)
      .gte("created_at", since);
    if (
      liveNow.data?.live_publish_id &&
      recent.data?.some((row) => row.id === liveNow.data?.live_publish_id)
    ) {
      const { data: domain } = await admin
        .from("domains")
        .select("hostname, status")
        .eq("site_id", siteId)
        .maybeSingle();
      const address = canonicalAddress({ slug: liveNow.data.slug }, domain);
      return { ok: true, url: addressUrl(address), address };
    }
    const { site, doc } = await loadDraftForPublish(siteId);
    const publishId = crypto.randomUUID();
    const publishedAt = new Date().toISOString();
    const snapshot = await buildAndStoreSnapshot(
      admin,
      site,
      doc,
      publishId,
      publishedAt,
    );

    const current = await admin
      .from("sites")
      .select("first_published_at, slug_locked_at, slug")
      .eq("id", siteId)
      .single();
    if (current.error || !current.data) {
      return { ok: false, error: PUBLISH_COPY.failed };
    }

    const inserted = await admin.from("site_publishes").insert({
      id: publishId,
      site_id: siteId,
      snapshot: snapshot as unknown as Json,
      published_by: user.id,
    });
    if (inserted.error) return { ok: false, error: PUBLISH_COPY.failed };

    const preexisting = new Set((recent.data ?? []).map((row) => row.id));
    const raced = await admin
      .from("site_publishes")
      .select("id")
      .eq("site_id", siteId)
      .gte("created_at", since)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });
    const winner = raced.data?.find((row) => !preexisting.has(row.id))?.id;
    if (winner && winner !== publishId) {
      await admin.from("site_publishes").delete().eq("id", publishId);
      const address = canonicalAddress(
        { slug: current.data.slug },
        (
          await admin
            .from("domains")
            .select("hostname, status")
            .eq("site_id", siteId)
            .maybeSingle()
        ).data,
      );
      return { ok: true, url: addressUrl(address), address };
    }

    const updated = await admin
      .from("sites")
      .update({
        live_publish_id: publishId,
        last_published_at: publishedAt,
        first_published_at: current.data.first_published_at ?? publishedAt,
        slug_locked_at: current.data.slug_locked_at ?? publishedAt,
      })
      .eq("id", siteId);
    if (updated.error) return { ok: false, error: PUBLISH_COPY.failed };

    await pruneOldPublishes(admin, siteId, publishId);
    await invalidateSiteCaches(siteId);

    const { data: domain } = await admin
      .from("domains")
      .select("hostname, status")
      .eq("site_id", siteId)
      .maybeSingle();
    const address = canonicalAddress({ slug: current.data.slug }, domain);
    return { ok: true, url: addressUrl(address), address };
  } catch {
    return { ok: false, error: PUBLISH_COPY.failed };
  }
}

export async function unpublishSite(siteId: string): Promise<UnpublishResult> {
  try {
    await assertOwner(siteId);
    const admin = createAdminClient();
    const updated = await admin
      .from("sites")
      .update({ live_publish_id: null })
      .eq("id", siteId);
    if (updated.error)
      return { ok: false, error: PUBLISH_COPY.unpublishFailed };
    await invalidateSiteCaches(siteId);
    return { ok: true };
  } catch {
    return { ok: false, error: PUBLISH_COPY.unpublishFailed };
  }
}
