import { parseTextContent } from "@/editor/content";
import { defaultContent } from "@/editor/commands";
import { maxTextCharsForBox } from "@/editor/textFit";
import { resolveAssetAlias } from "./assets";
import { textIsBlocked } from "./locked";
import { parseAskActionLine, type AskAction } from "./schema";
import type { AskPage, ValidateContext, ValidatedAction } from "./types";

function elementOnPage(page: AskPage, id: string) {
  return page.elements.find((element) => element.id === id);
}

function sectionOnPage(page: AskPage, id: string) {
  return page.sections.find((section) => section.id === id);
}

function validateTextFit(
  page: AskPage,
  elementId: string,
  text: string,
): string | null {
  const element = elementOnPage(page, elementId);
  if (!element || element.type !== "text") return "not a text element";
  const span = element.span ?? 1;
  const rows = element.rows ?? 1;
  const fontSize = element.fontSize ?? 18;
  const maxChars = maxTextCharsForBox(span, fontSize, rows);
  if (text.length > maxChars) return "text does not fit the box";
  return null;
}

function resolveAsset(ctx: ValidateContext, alias: string): string | null {
  return resolveAssetAlias(alias, ctx.aliases, ctx.attachmentAssetIds);
}

export function validateAction(
  line: string,
  ctx: ValidateContext,
): ValidatedAction {
  const parsed = parseAskActionLine(line);
  if (!parsed) return { ok: false, reason: "invalid action" };
  return validateParsedAction(parsed, ctx);
}

export function validateParsedAction(
  action: AskAction,
  ctx: ValidateContext,
): ValidatedAction {
  const { page } = ctx;

  if (action.a === "ask" || action.a === "none") {
    if (action.a === "ask" && textIsBlocked(action.q)) {
      return { ok: false, reason: "blocked content" };
    }
    if (action.a === "none" && action.why && textIsBlocked(action.why)) {
      return { ok: false, reason: "blocked content" };
    }
    return { ok: true, action };
  }

  if (action.why && textIsBlocked(action.why)) {
    return { ok: false, reason: "blocked content" };
  }

  switch (action.a) {
    case "setText": {
      const el = elementOnPage(page, action.id);
      if (!el) return { ok: false, reason: "unknown element" };
      if (el.locked) return { ok: false, reason: "locked element" };
      if (textIsBlocked(action.text))
        return { ok: false, reason: "blocked content" };
      const fit = validateTextFit(page, action.id, action.text);
      if (fit) return { ok: false, reason: fit };
      try {
        parseTextContent({ ...defaultContent("text"), text: action.text });
      } catch {
        return { ok: false, reason: "invalid text" };
      }
      return { ok: true, action };
    }
    case "setImage": {
      const el = elementOnPage(page, action.id);
      if (!el || el.type !== "image")
        return { ok: false, reason: "not an image" };
      if (el.locked) return { ok: false, reason: "locked element" };
      if (!resolveAsset(ctx, action.asset))
        return { ok: false, reason: "unknown asset" };
      if (textIsBlocked(action.alt))
        return { ok: false, reason: "blocked content" };
      return { ok: true, action };
    }
    case "swap": {
      const a = elementOnPage(page, action.id);
      const b = elementOnPage(page, action.with);
      if (!a || !b) return { ok: false, reason: "unknown element" };
      if (a.locked || b.locked) return { ok: false, reason: "locked element" };
      if (a.type !== b.type) return { ok: false, reason: "types differ" };
      return { ok: true, action };
    }
    case "hide":
    case "show": {
      const el = elementOnPage(page, action.id);
      if (!el) return { ok: false, reason: "unknown element" };
      if (el.locked) return { ok: false, reason: "locked element" };
      return { ok: true, action };
    }
    case "moveSection": {
      const section = sectionOnPage(page, action.id);
      if (!section) return { ok: false, reason: "unknown section" };
      if (section.locked) return { ok: false, reason: "locked section" };
      if (action.after && !sectionOnPage(page, action.after)) {
        return { ok: false, reason: "unknown section" };
      }
      if (action.before && !sectionOnPage(page, action.before)) {
        return { ok: false, reason: "unknown section" };
      }
      if (!action.after && !action.before) {
        return { ok: false, reason: "needs after or before" };
      }
      return { ok: true, action };
    }
    case "setSize": {
      const el = elementOnPage(page, action.id);
      if (!el) return { ok: false, reason: "unknown element" };
      if (el.locked) return { ok: false, reason: "locked element" };
      return { ok: true, action };
    }
    case "addImage": {
      const section = sectionOnPage(page, action.section);
      if (!section) return { ok: false, reason: "unknown section" };
      if (section.locked) return { ok: false, reason: "locked section" };
      if (!resolveAsset(ctx, action.asset))
        return { ok: false, reason: "unknown asset" };
      return { ok: true, action };
    }
    case "addText": {
      const section = sectionOnPage(page, action.section);
      if (!section) return { ok: false, reason: "unknown section" };
      if (section.locked) return { ok: false, reason: "locked section" };
      if (textIsBlocked(action.text))
        return { ok: false, reason: "blocked content" };
      return { ok: true, action };
    }
    case "addSection": {
      if (textIsBlocked(action.name))
        return { ok: false, reason: "blocked content" };
      if (action.after && !sectionOnPage(page, action.after)) {
        return { ok: false, reason: "unknown section" };
      }
      return { ok: true, action };
    }
    default:
      return { ok: false, reason: "invalid action" };
  }
}
