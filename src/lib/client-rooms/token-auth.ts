import { isClientLinkToken } from "@/lib/client-links/token";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ClientRoomLinkRow } from "./types";

export async function loadRoomForClientAction(
  slug: string,
  token: string,
): Promise<{ link: ClientRoomLinkRow; siteId: string } | null> {
  if (!isClientLinkToken(token)) return null;
  const admin = createAdminClient();
  const { data: site } = await admin
    .from("sites")
    .select("id, slug, deleted_at, live_publish_id")
    .eq("slug", slug)
    .is("deleted_at", null)
    .not("live_publish_id", "is", null)
    .maybeSingle();
  if (!site || site.slug !== slug) return null;

  const { data: link } = await admin
    .from("client_links")
    .select(
      "id, site_id, token, name, stage, project_label, client_email, proposal_summary, price_text, accepted_at, stripe_url, booking_url, phone, whatsapp, reference_notes, submission_id, done_at, handover_downloaded_at, note, hold_text, hold_until, active, show_prices, services, pinned_label",
    )
    .eq("site_id", site.id)
    .eq("token", token)
    .eq("active", true)
    .maybeSingle();
  if (!link || link.site_id !== site.id) return null;
  return {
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