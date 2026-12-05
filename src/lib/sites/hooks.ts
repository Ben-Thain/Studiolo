import "server-only";

import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { invalidateByTag } from "@vercel/functions";
import { canonicalAddress, studioloAddress } from "@/lib/addresses";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Side effects of site changes that later prompts implement. Callers (create,
 * duplicate, delete, restore) call them now so they never change:
 * - invalidateSiteCaches: prompt 09 (published-site caches).
 * - detachSiteDomain: prompt 11 (removes the custom domain from the Vercel
 *   project and deletes the domains row).
 */

function expire(tag: string) {
  revalidateTag(tag, { expire: 0 });
  try {
    updateTag(tag);
  } catch {
    // updateTag only runs inside a Server Action. Route handlers keep expire: 0.
  }
}

export async function invalidateSiteCaches(siteId: string): Promise<void> {
  expire(`site:${siteId}`);
  try {
    await invalidateByTag([`site:${siteId}`]);
  } catch {
    // Local and dev runs have no Vercel cache to purge.
  }
  try {
    const admin = createAdminClient();
    const { data: site } = await admin
      .from("sites")
      .select("slug")
      .eq("id", siteId)
      .maybeSingle();
    if (site?.slug) {
      expire(`site-slug:${site.slug}`);
      expire(`host:${site.slug.toLowerCase()}`);
      expire(`host:${studioloAddress(site.slug).toLowerCase()}`);
      revalidatePath(`/s/${site.slug}`, "layout");
    }
    const { data: domain } = await admin
      .from("domains")
      .select("hostname, alias_hostname, status")
      .eq("site_id", siteId)
      .maybeSingle();
    if (domain?.hostname) {
      expire(`host:${domain.hostname.toLowerCase()}`);
    }
    if (domain?.alias_hostname) {
      expire(`host:${domain.alias_hostname.toLowerCase()}`);
    }
    if (site?.slug) {
      void canonicalAddress(
        site,
        domain ? { hostname: domain.hostname, status: domain.status } : null,
      );
    }
  } catch {
    /* Supabase may be unset in some builds. */
  }
}

export async function detachSiteDomain(siteId: string): Promise<void> {
  void siteId;
}
