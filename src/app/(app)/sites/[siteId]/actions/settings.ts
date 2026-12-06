"use server";

import bcrypt from "bcryptjs";
import { forgetGateState } from "@/lib/publish/gate-state";
import { invalidateSiteCaches } from "@/lib/sites/hooks";
import { AREA_COPY, SITES_COPY } from "@/lib/sites/copy";
import { passwordIssue, settingsIssue } from "@/lib/sites/settings";
import { isValidSlug } from "@/lib/sites/slug";
import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { checkSlug } from "@/app/(app)/sites/actions";

export type SaveSettingsResult =
  | { ok: true; name: string }
  | {
      ok: false;
      field?: "name" | "slug" | "seoTitle" | "seoDescription" | "form";
      error: string;
      suggestion?: string | null;
    };

async function ownedSite(siteId: string) {
  await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("sites")
    .select("id, slug, slug_locked_at")
    .eq("id", siteId)
    .is("deleted_at", null)
    .maybeSingle();
  return data;
}

async function bumpGate(siteId: string, patch: Record<string, unknown>) {
  const admin = createAdminClient();
  const current = await admin
    .from("sites")
    .select("gate_version")
    .eq("id", siteId)
    .single();
  if (current.error || !current.data) {
    return { ok: false as const, error: AREA_COPY.passwordFailed };
  }
  const gateVersion = current.data.gate_version + 1;
  const updated = await admin
    .from("sites")
    .update({ ...patch, gate_version: gateVersion })
    .eq("id", siteId);
  if (updated.error)
    return { ok: false as const, error: AREA_COPY.passwordFailed };
  await invalidateSiteCaches(siteId);
  forgetGateState(siteId);
  return { ok: true as const, gateVersion };
}

export async function saveSiteSettings(input: {
  siteId: string;
  name: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  ogAssetId: string | null;
  faviconAssetId: string | null;
}): Promise<SaveSettingsResult> {
  const site = await ownedSite(input.siteId);
  if (!site) return { ok: false, field: "form", error: SITES_COPY.siteGone };
  const issue = settingsIssue(input);
  if (issue) return { ok: false, field: issue.field, error: issue.error };

  const locked = site.slug_locked_at !== null;
  const slug = input.slug.trim();
  if (!locked && slug !== site.slug) {
    if (!isValidSlug(slug)) {
      return { ok: false, field: "slug", error: SITES_COPY.slugInvalid };
    }
    const check = await checkSlug(slug);
    if (check.status === "invalid") {
      return { ok: false, field: "slug", error: SITES_COPY.slugInvalid };
    }
    if (check.status === "reserved") {
      return { ok: false, field: "slug", error: SITES_COPY.slugReserved };
    }
    if (check.status === "taken") {
      return {
        ok: false,
        field: "slug",
        error: SITES_COPY.slugTaken,
        suggestion: check.suggestion,
      };
    }
    if (check.status === "rate_limited") {
      return { ok: false, field: "slug", error: SITES_COPY.slugRateLimited };
    }
  }

  const supabase = await createClient();
  for (const assetId of [input.ogAssetId, input.faviconAssetId]) {
    if (!assetId) continue;
    const asset = await supabase
      .from("assets")
      .select("id")
      .eq("id", assetId)
      .eq("site_id", input.siteId)
      .maybeSingle();
    if (asset.error || !asset.data) {
      return { ok: false, field: "form", error: AREA_COPY.saveFailed };
    }
  }

  const name = input.name.trim();
  const patch: {
    name: string;
    seo_title: string | null;
    seo_description: string | null;
    og_asset_id: string | null;
    favicon_asset_id: string | null;
    slug?: string;
  } = {
    name,
    seo_title: input.seoTitle.trim() || null,
    seo_description: input.seoDescription.trim() || null,
    og_asset_id: input.ogAssetId,
    favicon_asset_id: input.faviconAssetId,
  };
  if (!locked) patch.slug = slug;
  const { error } = await supabase
    .from("sites")
    .update(patch)
    .eq("id", input.siteId);
  if (error) return { ok: false, field: "form", error: AREA_COPY.saveFailed };
  return { ok: true, name };
}

export async function setSitePassword(siteId: string, password: string) {
  const site = await ownedSite(siteId);
  if (!site) return { ok: false as const, error: SITES_COPY.siteGone };
  const plain = password.trim();
  const issue = passwordIssue(plain);
  if (issue) return { ok: false as const, error: issue };
  const hash = await bcrypt.hash(plain, 12);
  return bumpGate(siteId, { password_hash: hash, password_enabled: true });
}

export async function setSitePasswordEnabled(siteId: string, enabled: boolean) {
  const site = await ownedSite(siteId);
  if (!site) return { ok: false as const, error: SITES_COPY.siteGone };
  if (enabled) {
    const admin = createAdminClient();
    const row = await admin
      .from("sites")
      .select("password_hash")
      .eq("id", siteId)
      .single();
    if (row.error || !row.data?.password_hash) {
      return { ok: false as const, error: AREA_COPY.passwordFailed };
    }
  }
  return bumpGate(siteId, { password_enabled: enabled });
}
