import "server-only";

import { revalidateTag } from "next/cache";
import { canonicalAddress, studioloAddress } from "@/lib/addresses";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Side effects of site changes that later prompts implement. Callers (create,
 * duplicate, delete, restore) call them now so they never change:
 * - invalidateSiteCaches: prompt 09 (published-site caches).
 * - detachSiteDomain: prompt 11 (removes the custom domain from the Vercel
 *   project and deletes the domains row).
 */

export async function invalidateSiteCaches(siteId: string): Promise<void> {
  revalidateTag(`site:${siteId}`, "max");
  try {
    const admin = createAdminClient();
    const { data: site } = await admin
      .from("sites")
      .select("slug")
      .eq("id", siteId)
      .maybeSingle();
    if (site?.slug) {
      revalidateTag(`site-slug:${site.slug}`, "max");
      revalidateTag(`host:${site.slug.toLowerCase()}`, "max");
      revalidateTag(`host:${studioloAddress(site.slug).toLowerCase()}`, "max");
    }
    const { data: domain } = await admin
      .from("domains")
      .select("hostname, alias_hostname, status")
      .eq("site_id", siteId)
      .maybeSingle();
    if (domain?.hostname) {
      revalidateTag(`host:${domain.hostname.toLowerCase()}`, "max");
    }
    if (domain?.alias_hostname) {
      revalidateTag(`host:${domain.alias_hostname.toLowerCase()}`, "max");
    }
    if (site?.slug) {
      void canonicalAddress(
        site,
        domain
          ? { hostname: domain.hostname, status: domain.status }
          : null,
      );
    }
  } catch {
    /* Supabase may be unset in some builds. */
  }
}

export async function detachSiteDomain(siteId: string): Promise<void> {
  void siteId;
}
