import "server-only";

import { revalidatePath, revalidateTag, updateTag } from "next/cache";
import { dangerouslyDeleteByTag, getCache } from "@vercel/functions";
import { forgetGateState } from "@/lib/publish/gate-state";
import { forgetHostKeys } from "@/lib/publish/host-map";
import { canonicalAddress, studioloAddress } from "@/lib/addresses";
import { createAdminClient } from "@/lib/supabase/admin";
import { removeProjectDomainOrLog } from "@/lib/domains/vercel-remove-log";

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

async function purgeCdnTags(siteId: string, slugs: string[]): Promise<void> {
  const tags = [
    `site:${siteId}`,
    ...slugs.filter(Boolean).map((slug) => `site-slug:${slug}`),
  ];
  try {
    await dangerouslyDeleteByTag(tags, { revalidationDeadlineSeconds: 0 });
  } catch (error) {
    if (process.env.VERCEL === "1") throw error;
    /* Local dev has no Vercel CDN to purge. */
  }
}

export async function invalidateSiteCaches(
  siteId: string,
  options?: { previousSlug?: string },
): Promise<void> {
  expire(`site:${siteId}`);
  forgetGateState(siteId);
  try {
    await getCache().expireTag([`site:${siteId}`]);
  } catch {
    /* no runtime cache in local dev */
  }
  try {
    const admin = createAdminClient();
    const { data: site } = await admin
      .from("sites")
      .select("slug")
      .eq("id", siteId)
      .maybeSingle();
    const slugList = [options?.previousSlug, site?.slug].filter(
      (value, index, array): value is string =>
        Boolean(value) && array.indexOf(value) === index,
    );
    if (slugList.length) {
      await purgeCdnTags(siteId, slugList);
    } else {
      await purgeCdnTags(siteId, []);
    }
    if (site?.slug) {
      expire(`site-slug:${site.slug}`);
      expire(`host:${site.slug.toLowerCase()}`);
      expire(`host:${studioloAddress(site.slug).toLowerCase()}`);
      forgetHostKeys([
        site.slug.toLowerCase(),
        studioloAddress(site.slug).toLowerCase(),
      ]);
      revalidatePath(`/s/${site.slug}`, "layout");
    }
    if (options?.previousSlug && options.previousSlug !== site?.slug) {
      expire(`site-slug:${options.previousSlug}`);
      revalidatePath(`/s/${options.previousSlug}`, "layout");
    }
    const { data: domain } = await admin
      .from("domains")
      .select("hostname, alias_hostname, status")
      .eq("site_id", siteId)
      .maybeSingle();
    const hostKeys: string[] = [];
    if (domain?.hostname) {
      expire(`host:${domain.hostname.toLowerCase()}`);
      hostKeys.push(domain.hostname.toLowerCase());
    }
    if (domain?.alias_hostname) {
      expire(`host:${domain.alias_hostname.toLowerCase()}`);
      hostKeys.push(domain.alias_hostname.toLowerCase());
    }
    if (hostKeys.length) forgetHostKeys(hostKeys);
    if (site?.slug) {
      void canonicalAddress(
        site,
        domain ? { hostname: domain.hostname, status: domain.status } : null,
      );
    }
  } catch (error) {
    if (process.env.VERCEL === "1") throw error;
    /* Supabase may be unset in some builds. */
  }
}

export async function detachSiteDomain(
  siteId: string,
  hosts?: { hostname: string; alias_hostname: string | null } | null,
): Promise<void> {
  let hostname = hosts?.hostname ?? null;
  let alias = hosts?.alias_hostname ?? null;
  if (!hostname) {
    try {
      const admin = createAdminClient();
      const { data } = await admin
        .from("domains")
        .select("hostname, alias_hostname")
        .eq("site_id", siteId)
        .maybeSingle();
      hostname = data?.hostname ?? null;
      alias = data?.alias_hostname ?? null;
    } catch {
      return;
    }
  }
  if (!hostname) return;

  try {
    if (alias) await removeProjectDomainOrLog(siteId, alias);
    await removeProjectDomainOrLog(siteId, hostname);
  } catch (error) {
    console.error(
      `[sites] detachSiteDomain Vercel remove failed for ${siteId}`,
      error,
    );
  }

  const keys = [hostname, alias]
    .filter(Boolean)
    .map((value) => value!.toLowerCase());
  for (const key of keys) {
    expire(`host:${key}`);
    try {
      await getCache().expireTag([`host:${key}`]);
    } catch {
      /* no runtime cache in local dev */
    }
  }
  if (keys.length) forgetHostKeys(keys);
}
