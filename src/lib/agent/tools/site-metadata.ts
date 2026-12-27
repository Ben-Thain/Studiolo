import "server-only";

import { z } from "zod";
import { saveSiteSettings } from "@/app/(app)/sites/[siteId]/actions/settings";
import { isValidSlug } from "@/lib/sites/slug";
import { createClient } from "@/lib/supabase/server";
import { listRestorableSites } from "@/lib/home/data";
import { duplicateSite, restoreSite } from "@/app/(app)/sites/actions";
import type { AgentTool } from "../types";

function siteOf(ctxSiteId: string | undefined, arg?: string) {
  return arg ?? ctxSiteId ?? null;
}

async function siteSeoRow(siteId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("sites")
    .select(
      "name, slug, seo_title, seo_description, og_asset_id, favicon_asset_id, slug_locked_at",
    )
    .eq("id", siteId)
    .is("deleted_at", null)
    .maybeSingle();
  return data;
}

export const updateSiteMetadataTool: AgentTool<{
  siteId?: string;
  name?: string;
  slug?: string;
  seoTitle?: string;
  seoDescription?: string;
}> = {
  name: "update_site_metadata",
  description:
    "Update a site's display name, public slug, SEO title, or meta description. Reversible.",
  inputSchema: z
    .object({
      siteId: z.string().uuid().optional(),
      name: z.string().min(1).max(60).optional(),
      slug: z.string().min(1).max(60).optional(),
      seoTitle: z.string().max(70).optional(),
      seoDescription: z.string().max(200).optional(),
    })
    .strict(),
  safety: "reversible_write",
  async execute(ctx, args) {
    if (
      args.name === undefined &&
      args.slug === undefined &&
      args.seoTitle === undefined &&
      args.seoDescription === undefined
    ) {
      return { ok: false, summary: "Tell me what to update (name, slug, or SEO)." };
    }
    const siteId = siteOf(ctx.siteId, args.siteId);
    if (!siteId) return { ok: false, summary: "Which site?" };
    const row = await siteSeoRow(siteId);
    if (!row) return { ok: false, summary: "Site not found." };
    if (args.slug && row.slug_locked_at) {
      return {
        ok: false,
        summary: "This site's address is locked after publishing.",
      };
    }
    if (args.slug && !isValidSlug(args.slug.trim())) {
      return { ok: false, summary: "That slug isn't valid." };
    }

    const before = {
      name: row.name,
      slug: row.slug,
      seoTitle: row.seo_title ?? "",
      seoDescription: row.seo_description ?? "",
    };

    const result = await saveSiteSettings({
      siteId,
      name: args.name?.trim() ?? row.name,
      slug: args.slug?.trim() ?? row.slug,
      seoTitle: args.seoTitle ?? before.seoTitle,
      seoDescription: args.seoDescription ?? before.seoDescription,
      ogAssetId: row.og_asset_id,
      faviconAssetId: row.favicon_asset_id,
    });
    if (!result.ok) return { ok: false, summary: result.error };

    return {
      ok: true,
      summary: `Updated settings for ${result.name}.`,
      undo: { kind: "site_metadata", siteId, before },
    };
  },
};

export const duplicateSiteTool: AgentTool<{ siteId?: string }> = {
  name: "duplicate_site",
  description:
    "Duplicate a site as a new draft copy, including pages and assets. Reversible.",
  inputSchema: z.object({ siteId: z.string().uuid().optional() }).strict(),
  safety: "reversible_write",
  async execute(ctx, args) {
    const siteId = siteOf(ctx.siteId, args.siteId);
    if (!siteId) return { ok: false, summary: "Which site should I duplicate?" };
    const result = await duplicateSite(siteId);
    if (!result.ok) return { ok: false, summary: result.error };
    return {
      ok: true,
      summary: result.message,
      data: { siteId: result.siteId },
      undo: { kind: "create_site", siteId: result.siteId },
      navigateTo: `/sites/${result.siteId}`,
    };
  },
};

export const listDeletedSitesTool: AgentTool<Record<string, never>> = {
  name: "list_deleted_sites",
  description:
    "List soft-deleted sites that can still be restored within 30 days.",
  inputSchema: z.object({}).strict(),
  safety: "read",
  async execute() {
    const sites = await listRestorableSites();
    return {
      ok: true,
      summary:
        sites.length === 0
          ? "No recently deleted sites."
          : `${sites.length} deleted site${sites.length === 1 ? "" : "s"} can be restored.`,
      data: sites,
    };
  },
};

export const restoreSiteTool: AgentTool<{ siteId: string }> = {
  name: "restore_site",
  description:
    "Restore a soft-deleted site from Recently deleted back to draft. Requires confirmation.",
  inputSchema: z.object({ siteId: z.string().uuid() }).strict(),
  safety: "confirm_required",
  async buildConfirm(_ctx, args) {
    const sites = await listRestorableSites();
    const target = sites.find((site) => site.id === args.siteId);
    if (!target) return { ok: false, summary: "That site isn't restorable." };
    return {
      ok: true,
      card: {
        tool: "restore_site",
        title: `Restore ${target.name}`,
        subtitle: target.address,
        primaryLabel: "Restore site",
        secondaryLabel: "Cancel",
      },
    };
  },
  async execute(_ctx, args) {
    const result = await restoreSite(args.siteId);
    if (!result.ok) return { ok: false, summary: result.error };
    return {
      ok: true,
      summary: `Restored ${result.name}.`,
      navigateTo: `/sites/${result.siteId}`,
    };
  },
};

export const siteMetadataTools = [
  updateSiteMetadataTool,
  duplicateSiteTool,
  listDeletedSitesTool,
  restoreSiteTool,
];