"use server";

import { createHash } from "crypto";
import { requireUser } from "@/lib/auth/session";
import { getServerEnv } from "@/lib/env.server";
import { newClientLinkToken } from "@/lib/client-links/token";
import { newReplyCode } from "@/lib/client-rooms/reply-code";
import {
  validateClientLinkInput,
  validateClientLinkUpdate,
} from "@/lib/client-links/validate";
import { listProjects } from "@/lib/client-links/projects";
import { clientLinkUrl } from "@/lib/client-links/urls";
import { getPublicEnv } from "@/lib/env";
import { parseSiteSnapshot } from "@/lib/publish/parse-snapshot";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ClientLinkActionResult<T> =
  { ok: true; data: T } | { ok: false; code: string };

async function ownedLiveSite(siteId: string) {
  const user = await requireUser();
  if (!UUID.test(siteId)) return null;
  const supabase = await createClient();
  const { data: owned } = await supabase
    .from("sites")
    .select("id")
    .eq("id", siteId)
    .maybeSingle();
  if (!owned) return null;
  const admin = createAdminClient();
  const { data: site } = await admin
    .from("sites")
    .select("id, slug, live_publish_id, deleted_at, owner_id")
    .eq("id", siteId)
    .eq("owner_id", user.id)
    .is("deleted_at", null)
    .not("live_publish_id", "is", null)
    .maybeSingle();
  if (!site?.live_publish_id) return null;
  const { data: publish } = await admin
    .from("site_publishes")
    .select("snapshot")
    .eq("id", site.live_publish_id)
    .maybeSingle();
  const snapshot = publish?.snapshot
    ? parseSiteSnapshot(publish.snapshot, { slug: site.slug, id: site.id })
    : null;
  if (!snapshot) return null;
  return { user, site, snapshot };
}

export async function fetchClientLinkProjects(siteId: string) {
  const ctx = await ownedLiveSite(siteId);
  if (!ctx) return [];
  return listProjects(ctx.snapshot);
}

export async function listClientLinks(siteId: string) {
  await requireUser();
  if (!UUID.test(siteId)) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("client_links")
    .select("*")
    .eq("site_id", siteId)
    .order("created_at", { ascending: false });
  return data ?? [];
}

export async function createClientLink(
  siteId: string,
  input: unknown,
): Promise<ClientLinkActionResult<{ id: string; token: string; url: string }>> {
  const ctx = await ownedLiveSite(siteId);
  if (!ctx) return { ok: false, code: "publish_required" };
  const validated = validateClientLinkInput(input, ctx.snapshot);
  if (!validated.success) {
    const msg = validated.error.issues[0]?.message;
    if (msg === "services_required")
      return { ok: false, code: "services_required" };
    return { ok: false, code: "invalid" };
  }
  const data = validated.data;
  if (!data.name.trim()) return { ok: false, code: "name_required" };

  const admin = createAdminClient();
  const { count } = await admin
    .from("client_links")
    .select("id", { count: "exact", head: true })
    .eq("site_id", siteId);
  if ((count ?? 0) >= 50) return { ok: false, code: "link_cap" };

  const bucket = createHash("sha256")
    .update(`client-link|${ctx.user.id}|${getServerEnv().IP_HASH_SALT}`)
    .digest("hex");
  const { data: allowed } = await admin.rpc("rate_limit_hit", {
    b: bucket,
    window_seconds: 3600,
    max: 20,
  });
  if (allowed !== true) return { ok: false, code: "rate_limited" };

  const pinnedLabel = data.pinnedElementId
    ? (listProjects(ctx.snapshot).find((p) => p.id === data.pinnedElementId)
        ?.label ?? null)
    : null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const token = newClientLinkToken();
    const reply_code = newReplyCode();
    const { data: row, error } = await admin
      .from("client_links")
      .insert({
        site_id: siteId,
        token,
        reply_code,
        name: data.name,
        note: data.note,
        pinned_element_id: data.pinnedElementId ?? null,
        pinned_label: pinnedLabel,
        show_prices: data.showPrices,
        services: data.services,
        hold_text: data.holdText,
        hold_until: data.holdUntil,
        project_label: data.projectLabel,
        client_email: data.clientEmail,
        stage: data.stage ?? "pitch",
      })
      .select("id, token")
      .single();
    if (!error && row) {
      const { data: domain } = await admin
        .from("domains")
        .select("hostname")
        .eq("site_id", siteId)
        .eq("status", "connected")
        .maybeSingle();
      const env = getPublicEnv();
      const url = clientLinkUrl({
        slug: ctx.site.slug,
        token: row.token,
        canonicalHost: domain?.hostname ?? null,
        appOrigin: env.NEXT_PUBLIC_APP_URL,
      });
      return { ok: true, data: { ...row, url } };
    }
    if (error?.code !== "23505") break;
  }
  return { ok: false, code: "failed" };
}

export async function updateClientLink(
  siteId: string,
  linkId: string,
  input: unknown,
): Promise<ClientLinkActionResult<null>> {
  const ctx = await ownedLiveSite(siteId);
  if (!ctx) return { ok: false, code: "failed" };
  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("client_links")
    .select("hold_until")
    .eq("id", linkId)
    .eq("site_id", siteId)
    .maybeSingle();
  if (!existing) return { ok: false, code: "failed" };
  const validated = validateClientLinkUpdate(
    input,
    ctx.snapshot,
    existing.hold_until,
  );
  if (!validated.success) return { ok: false, code: "invalid" };
  const data = validated.data;
  const pinnedLabel = data.pinnedElementId
    ? (listProjects(ctx.snapshot).find((p) => p.id === data.pinnedElementId)
        ?.label ?? null)
    : null;
  const { error } = await admin
    .from("client_links")
    .update({
      name: data.name,
      note: data.note,
      pinned_element_id: data.pinnedElementId ?? null,
      pinned_label: pinnedLabel,
      show_prices: data.showPrices,
      services: data.services,
      hold_text: data.holdText,
      hold_until: data.holdUntil,
    })
    .eq("id", linkId)
    .eq("site_id", siteId);
  if (error) return { ok: false, code: "failed" };
  return { ok: true, data: null };
}

export async function setClientLinkActive(
  siteId: string,
  linkId: string,
  active: boolean,
): Promise<ClientLinkActionResult<null>> {
  const ctx = await ownedLiveSite(siteId);
  if (!ctx) return { ok: false, code: "failed" };
  const admin = createAdminClient();
  const { error } = await admin
    .from("client_links")
    .update({ active })
    .eq("id", linkId)
    .eq("site_id", siteId);
  if (error) return { ok: false, code: "failed" };
  return { ok: true, data: null };
}

export async function deleteClientLink(
  siteId: string,
  linkId: string,
): Promise<ClientLinkActionResult<null>> {
  const ctx = await ownedLiveSite(siteId);
  if (!ctx) return { ok: false, code: "failed" };
  const admin = createAdminClient();
  const { data: row } = await admin
    .from("client_links")
    .select("active")
    .eq("id", linkId)
    .eq("site_id", siteId)
    .maybeSingle();
  if (!row || row.active) return { ok: false, code: "active" };
  const { data: files } = await admin
    .from("client_room_files")
    .select("storage_path")
    .eq("link_id", linkId);
  const paths = (files ?? [])
    .map((file) => file.storage_path)
    .filter((path): path is string => Boolean(path));
  if (paths.length) {
    await admin.storage.from("client-room-files").remove(paths);
  }
  const { error } = await admin
    .from("client_links")
    .delete()
    .eq("id", linkId)
    .eq("site_id", siteId);
  if (error) return { ok: false, code: "failed" };
  return { ok: true, data: null };
}
