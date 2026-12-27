import "server-only";

import { cache } from "react";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { getSite } from "@/lib/sites/data";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Live-site client links for the site shell, once per request. */
export const listClientLinksForShell = cache(async (siteId: string) => {
  await requireUser();
  if (!UUID.test(siteId)) return [];
  const site = await getSite(siteId);
  if (site.status !== "live") return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("client_links")
    .select(
      "id, name, token, note, active, opens_count, last_opened_at, show_prices, pinned_label, pinned_element_id, hold_text, hold_until, services",
    )
    .eq("site_id", siteId)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load client links.");
  return data ?? [];
});