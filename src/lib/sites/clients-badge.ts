import "server-only";

import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSite } from "@/lib/sites/data";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Unread enquiries + rooms for the site shell badge, once per request. */
export const countClientsSidebarBadge = cache(async (siteId: string) => {
  if (!UUID.test(siteId)) return 0;
  await getSite(siteId);
  const admin = createAdminClient();
  const [{ data: submissions }, { data: links }] = await Promise.all([
    admin.from("submissions").select("id").eq("site_id", siteId),
    admin
      .from("client_links")
      .select("id, submission_id")
      .eq("site_id", siteId),
  ]);
  const linkedIds = new Set(
    (links ?? []).map((r) => r.submission_id).filter(Boolean),
  );
  const newEnquiries = (submissions ?? []).filter(
    (s) => !linkedIds.has(s.id),
  ).length;
  const linkIds = (links ?? []).map((l) => l.id);
  if (!linkIds.length) return newEnquiries;
  const { data: unreadRows } = await admin
    .from("client_room_messages")
    .select("link_id")
    .in("link_id", linkIds)
    .eq("author", "client")
    .eq("verified", true)
    .is("read_by_pro_at", null);
  const roomsWithUnread = new Set((unreadRows ?? []).map((r) => r.link_id))
    .size;
  return newEnquiries + roomsWithUnread;
});