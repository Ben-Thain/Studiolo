import "server-only";

import { applyCommand } from "@/editor/commands";
import { inverseChanges, mergeChanges, snapshotDoc } from "@/editor/changes";
import type { DraftChanges } from "@/editor/schema";
import { loadEditorDoc } from "@/lib/editor/load";
import { saveSiteDraft } from "@/lib/editor/save";
import { buildDocAssetAliases } from "@/lib/ask/assets";
import { ASK_MAX_ACTIONS } from "@/lib/ask/constants";
import { mapAction } from "@/lib/ask/map";
import { toAskPage } from "@/lib/ask/page-view";
import { AskJsonlParser } from "@/lib/ask/parse";
import { buildAskSystemPrompt } from "@/lib/ask/system-prompt";
import { selectAskProvider } from "@/lib/ask/stub";
import { validateParsedAction } from "@/lib/ask/validate";
import type { AskView } from "@/lib/ask/types";
import { getSitePages, homePageOf } from "@/lib/sites/data";

export type EditSiteResult =
  | {
      ok: true;
      summary: string;
      applied: number;
      inverse: DraftChanges;
      revision: number;
    }
  | { ok: false; summary: string; code?: "limit" | "none" | "error" };

export async function editSiteOnServer(args: {
  siteId: string;
  pageId?: string;
  instruction: string;
  view?: AskView;
}): Promise<EditSiteResult> {
  const pages = await getSitePages(args.siteId);
  const pageId =
    args.pageId && pages.some((page) => page.id === args.pageId)
      ? args.pageId
      : homePageOf(pages)?.id;
  if (!pageId) return { ok: false, summary: "This site has no pages to edit." };

  let doc = await loadEditorDoc(args.siteId);
  const view: AskView = args.view ?? "desktop";
  const page = toAskPage(doc, pageId, view, []);
  const aliases = buildDocAssetAliases(doc, pageId);
  const validateCtx = {
    page,
    view,
    aliases,
    attachmentAssetIds: new Map<string, string>(),
  };
  const mapCtx = { ...validateCtx, doc, pageId };

  const before = snapshotDoc(doc);
  let changes: DraftChanges = {};
  const notes: string[] = [];
  let applied = 0;

  const provider = selectAskProvider();
  const parser = new AskJsonlParser();
  const systemPrompt = buildAskSystemPrompt();

  try {
    for await (const chunk of provider.stream({
      systemPrompt,
      page,
      request: args.instruction,
      attachments: [],
    })) {
      for (const event of parser.push(chunk.text)) {
        if (event.type === "skip") continue;
        const validated = validateParsedAction(event.action, validateCtx);
        if (!validated.ok) continue;
        const action = validated.action;
        if (action.a === "ask") {
          return { ok: false, summary: action.q, code: "none" };
        }
        if (action.a === "none") {
          return {
            ok: false,
            summary: action.why ?? "No change needed.",
            code: "none",
          };
        }
        const commands = mapAction(action, { ...mapCtx, doc });
        for (const command of commands) {
          const result = applyCommand(doc, command);
          doc = result.doc;
          changes = mergeChanges(changes, result.changes);
        }
        applied += 1;
        if ("why" in action && action.why) notes.push(action.why);
        if (applied >= ASK_MAX_ACTIONS) break;
      }
      if (applied >= ASK_MAX_ACTIONS) break;
    }
    for (const event of parser.flush()) {
      if (event.type === "skip" || applied >= ASK_MAX_ACTIONS) continue;
      const validated = validateParsedAction(event.action, validateCtx);
      if (!validated.ok) continue;
      const action = validated.action;
      if (action.a === "ask" || action.a === "none") continue;
      const commands = mapAction(action, { ...mapCtx, doc });
      for (const command of commands) {
        const result = applyCommand(doc, command);
        doc = result.doc;
        changes = mergeChanges(changes, result.changes);
      }
      applied += 1;
      if ("why" in action && action.why) notes.push(action.why);
    }
  } catch {
    return { ok: false, summary: "Bloub couldn't edit that site.", code: "error" };
  }

  if (applied === 0) {
    return { ok: false, summary: "Nothing changed on the site.", code: "none" };
  }

  const saved = await saveSiteDraft({
    siteId: args.siteId,
    expectedRevision: doc.revision,
    changes,
  });
  if (!saved.ok) {
    return { ok: false, summary: "Couldn't save the site edit.", code: "error" };
  }

  return {
    ok: true,
    summary:
      notes[0] && notes[0] !== "Stub reply"
        ? notes[0]
        : `Updated ${applied} thing${applied === 1 ? "" : "s"}.`,
    applied,
    inverse: inverseChanges(doc, before),
    revision: saved.revision,
  };
}
