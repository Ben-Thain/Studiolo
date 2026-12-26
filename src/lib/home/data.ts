import "server-only";

import { cache } from "react";
import { addressUrl, canonicalAddress, type SiteDomain } from "@/lib/addresses";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { trialLineText } from "@/lib/trial";
import type { AccountDomainSummary } from "@/lib/home/delete-account-copy";
import { isTemplateId, type TemplateId } from "@/templates/index";
import { SITE_OWNER_SELECT } from "@/types/database";

/**
 * Reads for the home shell (prompt 03). Every read runs as the signed-in user
 * through RLS; nothing here uses the service role.
 */

export type HomeProfile = {
  display_name: string;
  notification_email: string | null;
  trial_started_at: string;
};

export type HomeContext = {
  userId: string;
  email: string;
  /** Set while a login email change waits for confirmation. */
  newEmail: string | null;
  profile: HomeProfile;
};

/** The user and their profile, once per request. */
export const getHomeContext = cache(async (): Promise<HomeContext> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, notification_email, trial_started_at")
    .eq("id", user.id)
    .maybeSingle();
  if (error || !data) {
    throw new Error("Could not load your profile.");
  }
  return {
    userId: user.id,
    email: user.email ?? "",
    newEmail: user.new_email ?? null,
    profile: data,
  };
});

function initialsOf(name: string, email: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
  }
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (email[0] ?? "?").toUpperCase();
}

/** The sidebar footer of both shells: trial line and account row. */
export async function getAccountLine(): Promise<{
  trialText: string;
  initials: string;
  name: string;
}> {
  const { email, profile } = await getHomeContext();
  return {
    trialText: trialLineText(profile),
    initials: initialsOf(profile.display_name, email),
    name: profile.display_name.trim() || email,
  };
}

export type SiteListItem = {
  id: string;
  name: string;
  status: "live" | "draft";
  passwordOn: boolean;
  hasDomain: boolean;
  address: string;
  /** The canonical address as a URL, for View live. */
  url: string;
  lastEditedAt: string;
  unreadCount: number;
  thumbnailSrc: string;
  /** Recent client-room open, when any link was opened. */
  clientRoomActivity: string | null;
};

export type DeletedSiteItem = {
  id: string;
  name: string;
  slug: string;
  address: string;
  deletedAt: string;
  purgeAfter: string;
};

/** The user's sites, not deleted, most recently edited first. */
export async function listSites(): Promise<SiteListItem[]> {
  await requireUser();
  const supabase = await createClient();
  const { data: sites, error } = await supabase
    .from("sites")
    .select(SITE_OWNER_SELECT)
    .is("deleted_at", null)
    .order("draft_updated_at", { ascending: false })
    .returns<
      {
        id: string;
        name: string;
        slug: string;
        live_publish_id: string | null;
        password_enabled: boolean;
        draft_updated_at: string;
        template_id: string | null;
      }[]
    >();
  if (error) throw new Error("Could not load your sites.");
  if (!sites.length) return [];

  const { data: domains, error: domainError } = await supabase
    .from("domains")
    .select("site_id, hostname, status")
    .in(
      "site_id",
      sites.map((site) => site.id),
    );
  if (domainError) throw new Error("Could not load your sites.");
  const bySite = new Map<string, SiteDomain>(
    domains.map((d) => [d.site_id, { hostname: d.hostname, status: d.status }]),
  );

  const siteIds = sites.map((site) => site.id);
  const { data: unreadRows, error: unreadError } = await supabase
    .from("submissions")
    .select("site_id")
    .in("site_id", siteIds)
    .is("read_at", null);
  if (unreadError) throw new Error("Could not load your sites.");
  const unreadBySite = new Map<string, number>();
  for (const row of unreadRows ?? []) {
    unreadBySite.set(row.site_id, (unreadBySite.get(row.site_id) ?? 0) + 1);
  }

  const { data: linkRows, error: linkError } = await supabase
    .from("client_links")
    .select("site_id, last_opened_at, opens_count")
    .in("site_id", siteIds);
  if (linkError) throw new Error("Could not load your sites.");
  const roomActivityBySite = new Map<string, string>();
  for (const row of linkRows ?? []) {
    if (!row.opens_count || !row.last_opened_at) continue;
    const prev = roomActivityBySite.get(row.site_id);
    if (!prev || row.last_opened_at > prev) {
      roomActivityBySite.set(row.site_id, row.last_opened_at);
    }
  }

  function thumbFor(templateId: string | null): string {
    const id: TemplateId =
      templateId && isTemplateId(templateId) ? templateId : "still";
    return `/templates/${id}/thumb-desktop.webp`;
  }

  return sites.map((site) => {
    const domain = bySite.get(site.id);
    const address = canonicalAddress(site, domain);
    return {
      id: site.id,
      name: site.name,
      status: site.live_publish_id ? "live" : "draft",
      passwordOn: site.password_enabled,
      hasDomain: domain !== undefined,
      address,
      url: addressUrl(address),
      lastEditedAt: site.draft_updated_at,
      unreadCount: unreadBySite.get(site.id) ?? 0,
      thumbnailSrc: thumbFor(site.template_id),
      clientRoomActivity: roomActivityBySite.get(site.id) ?? null,
    };
  });
}

const nowIso = () => new Date().toISOString();

/** Soft-deleted sites the user can still restore. */
export async function listRestorableSites(): Promise<DeletedSiteItem[]> {
  await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sites")
    .select("id, name, slug, deleted_at, purge_after")
    .not("deleted_at", "is", null)
    .gt("purge_after", nowIso())
    .order("deleted_at", { ascending: false });
  if (error) throw new Error("Could not load recently deleted sites.");
  return data.map((site) => ({
    id: site.id,
    name: site.name,
    slug: site.slug,
    address: canonicalAddress(site, null),
    deletedAt: site.deleted_at!,
    purgeAfter: site.purge_after!,
  }));
}

/** Count for the quiet Recently deleted link. */
export async function countRestorableSites(): Promise<number> {
  await requireUser();
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("sites")
    .select("id", { count: "exact", head: true })
    .not("deleted_at", "is", null)
    .gt("purge_after", nowIso());
  if (error) throw new Error("Could not load recently deleted sites.");
  return count ?? 0;
}

/** Connected custom domains across the user's sites (for Delete account dialog). */
export async function getAccountDomainSummary(): Promise<AccountDomainSummary> {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: sites, error: sitesError } = await supabase
    .from("sites")
    .select("id")
    .eq("owner_id", user.id);
  if (sitesError) throw new Error("Could not load your domains.");
  const ids = (sites ?? []).map((row) => row.id);
  if (!ids.length) return { count: 0, hostname: null };
  const { data: domains, error } = await supabase
    .from("domains")
    .select("hostname")
    .in("site_id", ids);
  if (error) throw new Error("Could not load your domains.");
  const hostnames = (domains ?? []).map((row) => row.hostname).filter(Boolean);
  return {
    count: hostnames.length,
    hostname: hostnames.length === 1 ? hostnames[0]! : null,
  };
}

/** How many sites the user has (not deleted), for the Delete account copy. */
export async function countSites(): Promise<number> {
  await requireUser();
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("sites")
    .select("id", { count: "exact", head: true })
    .is("deleted_at", null);
  if (error) throw new Error("Could not load your sites.");
  return count ?? 0;
}
