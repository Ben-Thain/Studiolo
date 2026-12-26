import { isClientLinkToken } from "@/lib/client-links/token";
import { gateUnlockedForSite } from "@/lib/publish/gate-access";
import { readGateSecret } from "@/lib/publish/gate-secret";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ClientRoomLinkRow } from "./types";

export type ClientRoomLoadResult =
  | { kind: "ok"; link: ClientRoomLinkRow; siteId: string }
  | { kind: "not_found" }
  | { kind: "forbidden" };

export async function loadRoomForClientAction(
  slug: string,
  token: string,
  cookieHeader?: string | null,
): Promise<ClientRoomLoadResult> {
  if (!isClientLinkToken(token)) return { kind: "not_found" };
  const admin = createAdminClient();
  const { data: site } = await admin
    .from("sites")
    .select(
      "id, slug, deleted_at, live_publish_id, password_enabled, gate_version",
    )
    .eq("slug", slug)
    .is("deleted_at", null)
    .not("live_publish_id", "is", null)
    .maybeSingle();
  if (!site || site.slug !== slug) return { kind: "not_found" };

  if (site.password_enabled) {
    const secret = readGateSecret();
    if (!secret) return { kind: "forbidden" };
    const unlocked = await gateUnlockedForSite({
      cookieHeader: cookieHeader ?? null,
      siteId: site.id,
      gateVersion: site.gate_version,
      secret,
    });
    if (!unlocked) return { kind: "forbidden" };
  }

  const { data: link } = await admin
    .from("client_links")
    .select(
      "id, site_id, token, name, stage, project_label, client_email, proposal_summary, price_text, accepted_at, stripe_url, booking_url, phone, whatsapp, reference_notes, submission_id, done_at, handover_downloaded_at, note, hold_text, hold_until, active, show_prices, services, pinned_label",
    )
    .eq("site_id", site.id)
    .eq("token", token)
    .eq("active", true)
    .maybeSingle();
  if (!link || link.site_id !== site.id) return { kind: "not_found" };
  return {
    kind: "ok",
    siteId: site.id,
    link: link as ClientRoomLinkRow,
  };
}

export async function clientRoomRateLimit(
  token: string,
  action: string,
  maxPerHour: number,
): Promise<boolean> {
  const admin = createAdminClient();
  const bucket = `client-room:${token}:${action}`;
  const { data: allowed } = await admin.rpc("rate_limit_hit", {
    b: bucket,
    window_seconds: 3600,
    max: maxPerHour,
  });
  return allowed === true;
}