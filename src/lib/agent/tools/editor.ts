import "server-only";

import { z } from "zod";
import { loadEditorDoc } from "@/lib/editor/load";
import { toAskPage } from "@/lib/ask/page-view";
import { getSitePages, homePageOf } from "@/lib/sites/data";
import { ASK_DAILY_LIMIT } from "@/lib/ask/constants";
import { skipAskDailyLimitForTesting } from "@/lib/ask/testing-override";
import { askUsageRefund, askUsageTake } from "@/lib/ask/usage";
import { editSiteOnServer } from "../edit-site";
import type { AgentTool } from "../types";

export const inspectSiteTool: AgentTool<{
  siteId?: string;
  pageId?: string;
}> = {
  name: "inspect_site",
  description:
    "Inspect a site's pages, sections, and text so you can edit accurately. Opening hours live in page text.",
  inputSchema: z
    .object({
      siteId: z.string().uuid().optional(),
      pageId: z.string().uuid().optional(),
    })
    .strict(),
  safety: "read",
  async execute(ctx, args) {
    const siteId = args.siteId ?? ctx.siteId;
    if (!siteId) return { ok: false, summary: "Which site?" };
    const pages = await getSitePages(siteId);
    const pageId =
      args.pageId ?? ctx.pageId ?? homePageOf(pages)?.id ?? pages[0]?.id;
    if (!pageId) return { ok: false, summary: "No pages on this site." };
    const doc = await loadEditorDoc(siteId);
    const page = toAskPage(doc, pageId, "desktop", []);
    return {
      ok: true,
      summary: `Inspected ${page.title}`,
      data: {
        pages: pages.map((item) => ({ id: item.id, title: item.title })),
        page,
      },
    };
  },
};

export const editSiteTool: AgentTool<{
  siteId?: string;
  pageId?: string;
  instruction: string;
}> = {
  name: "edit_site",
  description:
    "Edit site copy, sections, opening hours, or layout using the Studiolo editing engine. Works on desktop and mobile. Reversible.",
  inputSchema: z
    .object({
      siteId: z.string().uuid().optional(),
      pageId: z.string().uuid().optional(),
      instruction: z.string().min(1).max(500),
    })
    .strict(),
  safety: "reversible_write",
  async execute(ctx, args) {
    const siteId = args.siteId ?? ctx.siteId;
    if (!siteId) return { ok: false, summary: "Which site should I edit?" };

    const skip = skipAskDailyLimitForTesting(ctx.testingOverride);
    let reserved = false;
    if (!skip) {
      const usage = await askUsageTake(ctx.userId, ASK_DAILY_LIMIT);
      if (!usage.ok) {
        return {
          ok: false,
          summary: "Daily edit limit reached.",
          usedEditLimit: true,
        };
      }
      reserved = true;
    }

    const result = await editSiteOnServer({
      siteId,
      pageId: args.pageId ?? ctx.pageId,
      instruction: args.instruction,
    });

    if (!result.ok) {
      if (reserved) {
        try {
          await askUsageRefund(ctx.userId);
        } catch {
          // ignore
        }
      }
      return { ok: false, summary: result.summary };
    }

    return {
      ok: true,
      summary: result.summary,
      data: { applied: result.applied, siteId },
      undo: {
        kind: "draft",
        siteId,
        expectedRevision: result.revision,
        inverse: result.inverse,
      },
      undoLabel: "Undo",
    };
  },
};

export const auditSiteTool: AgentTool<{
  siteId?: string;
}> = {
  name: "audit_site",
  description:
    "Deep-read every page, section, and text block on a site for SEO, copy, or accessibility reviews.",
  inputSchema: z.object({ siteId: z.string().uuid().optional() }).strict(),
  safety: "read",
  async execute(ctx, args) {
    const siteId = args.siteId ?? ctx.siteId;
    if (!siteId) return { ok: false, summary: "Which site?" };
    const pages = await getSitePages(siteId);
    if (pages.length === 0) return { ok: false, summary: "No pages on this site." };
    const doc = await loadEditorDoc(siteId);
    const audited = pages.map((page) =>
      toAskPage(doc, page.id, "desktop", []),
    );
    return {
      ok: true,
      summary: `Audited ${pages.length} page${pages.length === 1 ? "" : "s"}.`,
      data: {
        pages: audited,
        pageCount: pages.length,
        sectionCount: audited.reduce((sum, page) => sum + page.sections.length, 0),
      },
    };
  },
};

export const editorTools = [inspectSiteTool, auditSiteTool, editSiteTool];
