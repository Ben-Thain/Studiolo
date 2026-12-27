import "server-only";

import { z } from "zod";
import {
  createSite,
  deleteSite,
} from "@/app/(app)/sites/actions";
import {
  publishSite,
  unpublishSite,
} from "@/app/(app)/sites/[siteId]/actions/publish";
import { listSites } from "@/lib/home/data";
import { getSite, getSitePages } from "@/lib/sites/data";
import { deriveSlug } from "@/lib/sites/slug";
import { isTemplateId } from "@/templates/index";
import type { AgentTool } from "../types";

const siteIdSchema = z.object({
  siteId: z.string().uuid().optional(),
});

function resolveSiteId(
  ctxSiteId: string | undefined,
  argSiteId: string | undefined,
): string | null {
  return argSiteId ?? ctxSiteId ?? null;
}

export const listSitesTool: AgentTool<Record<string, never>> = {
  name: "list_sites",
  description: "List the signed-in user's sites with status and unread counts.",
  inputSchema: z.object({}).strict(),
  safety: "read",
  async execute() {
    const sites = await listSites();
    return {
      ok: true,
      summary:
        sites.length === 0
          ? "You have no sites yet."
          : `${sites.length} site${sites.length === 1 ? "" : "s"}: ${sites
              .map((site) => site.name)
              .join(", ")}`,
      data: sites.map((site) => ({
        id: site.id,
        name: site.name,
        status: site.status,
        address: site.address,
        unreadCount: site.unreadCount,
      })),
    };
  },
};

export const getSiteTool: AgentTool<{ siteId?: string }> = {
  name: "get_site",
  description: "Get one site's name, status, address, and pages.",
  inputSchema: siteIdSchema.strict(),
  safety: "read",
  async execute(ctx, args) {
    const siteId = resolveSiteId(ctx.siteId, args.siteId);
    if (!siteId) return { ok: false, summary: "Which site?" };
    const [site, pages] = await Promise.all([
      getSite(siteId),
      getSitePages(siteId),
    ]);
    return {
      ok: true,
      summary: `${site.name} is ${site.status}`,
      data: {
        id: site.id,
        name: site.name,
        status: site.status,
        address: site.address,
        pages: pages.map((page) => ({ id: page.id, title: page.title })),
      },
    };
  },
};

export const createSiteTool: AgentTool<{
  name: string;
  templateId?: string;
}> = {
  name: "create_site",
  description:
    "Create a new draft site from Still, Plinth, Linen, Gouache, Folio, or Blank.",
  inputSchema: z
    .object({
      name: z.string().min(1).max(60),
      templateId: z
        .enum(["still", "plinth", "linen", "gouache", "folio", "blank"])
        .optional(),
    })
    .strict(),
  safety: "reversible_write",
  async execute(_ctx, args) {
    const templateId = args.templateId ?? "still";
    if (!isTemplateId(templateId)) {
      return { ok: false, summary: "Unknown template." };
    }
    const result = await createSite({
      name: args.name,
      slug: deriveSlug(args.name),
      templateId,
    });
    if (!result.ok) return { ok: false, summary: result.error };
    return {
      ok: true,
      summary: `Created draft site ${args.name}.`,
      data: { siteId: result.siteId },
      undo: { kind: "create_site", siteId: result.siteId },
      undoLabel: "Undo",
      navigateTo: `/sites/${result.siteId}`,
    };
  },
};

export const publishSiteTool: AgentTool<{ siteId?: string }> = {
  name: "publish_site",
  description: "Publish a site live. Requires user confirmation.",
  inputSchema: siteIdSchema.strict(),
  safety: "confirm_required",
  async buildConfirm(ctx, args) {
    const siteId = resolveSiteId(ctx.siteId, args.siteId);
    if (!siteId) return { ok: false, summary: "Which site should I publish?" };
    const site = await getSite(siteId);
    return {
      ok: true,
      card: {
        tool: "publish_site",
        title: `Publish ${site.name}`,
        subtitle: `/${site.slug}`,
        preview: site.status === "live" ? undefined : "Draft → Live",
        primaryLabel: "Publish live",
        secondaryLabel: "Preview",
        secondaryHref: `/sites/${siteId}`,
      },
    };
  },
  async execute(_ctx, args) {
    const siteId = args.siteId;
    if (!siteId) return { ok: false, summary: "Missing site." };
    const result = await publishSite(siteId);
    if (!result.ok) return { ok: false, summary: result.error };
    return { ok: true, summary: `Published ${result.address}.`, data: result };
  },
};

export const unpublishSiteTool: AgentTool<{ siteId?: string }> = {
  name: "unpublish_site",
  description: "Take a live site offline. Requires user confirmation.",
  inputSchema: siteIdSchema.strict(),
  safety: "confirm_required",
  async buildConfirm(ctx, args) {
    const siteId = resolveSiteId(ctx.siteId, args.siteId);
    if (!siteId) return { ok: false, summary: "Which site should I unpublish?" };
    const site = await getSite(siteId);
    return {
      ok: true,
      card: {
        tool: "unpublish_site",
        title: `Unpublish ${site.name}`,
        subtitle: site.address,
        primaryLabel: "Unpublish",
        secondaryLabel: "Preview",
        secondaryHref: `/sites/${siteId}`,
      },
    };
  },
  async execute(_ctx, args) {
    if (!args.siteId) return { ok: false, summary: "Missing site." };
    const result = await unpublishSite(args.siteId);
    if (!result.ok) return { ok: false, summary: result.error };
    return { ok: true, summary: "Site is a draft again." };
  },
};

export const deleteSiteTool: AgentTool<{ siteId?: string }> = {
  name: "delete_site",
  description:
    "Soft-delete a site for 30 days. Requires user confirmation. Never removes the Made with Studiolo credit.",
  inputSchema: siteIdSchema.strict(),
  safety: "confirm_required",
  async buildConfirm(ctx, args) {
    const siteId = resolveSiteId(ctx.siteId, args.siteId);
    if (!siteId) return { ok: false, summary: "Which site should I delete?" };
    const site = await getSite(siteId);
    return {
      ok: true,
      card: {
        tool: "delete_site",
        title: `Delete ${site.name}`,
        subtitle: "You can restore it for 30 days.",
        primaryLabel: "Delete site",
      },
    };
  },
  async execute(_ctx, args) {
    if (!args.siteId) return { ok: false, summary: "Missing site." };
    const result = await deleteSite(args.siteId);
    if (!result.ok) return { ok: false, summary: "Couldn't delete that site." };
    return {
      ok: true,
      summary: "Site moved to Recently deleted.",
      navigateTo: "/sites",
    };
  },
};

export const siteTools = [
  listSitesTool,
  getSiteTool,
  createSiteTool,
  publishSiteTool,
  unpublishSiteTool,
  deleteSiteTool,
];
