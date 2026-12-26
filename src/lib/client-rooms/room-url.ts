import { clientLinkUrl } from "@/lib/client-links/urls";
import { getPublicEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

/** Server-only: builds a client room URL (not a `"use server"` action). */
export async function roomUrl(siteId: string, token: string) {
  const admin = createAdminClient();
  const { data: site } = await admin
    .from("sites")
    .select("slug")
    .eq("id", siteId)
    .maybeSingle();
  const { data: domain } = await admin
    .from("domains")
    .select("hostname")
    .eq("site_id", siteId)
    .eq("status", "connected")
    .maybeSingle();
  const env = getPublicEnv();
  if (!site) throw new Error("site");
  return clientLinkUrl({
    slug: site.slug,
    token,
    canonicalHost: domain?.hostname ?? null,
    appOrigin: env.NEXT_PUBLIC_APP_URL,
  });
}