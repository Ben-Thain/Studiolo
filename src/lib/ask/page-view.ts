import { layoutFor } from "@/editor/commands";
import { orderedSectionsForPage } from "@/editor/section-order";
import type { EditorDoc } from "@/editor/types";
import { buildDocAssetAliases } from "./assets";
import { isLockedElement, isLockedSection } from "./locked";
import type { AskPage, AskView } from "./types";

function textSnippet(text: string, max = 240): string {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1)}…`;
}

/** Shrink the draft to the fields the Ask model may see. */
export function toAskPage(
  doc: EditorDoc,
  pageId: string,
  view: AskView,
  elementIds: string[],
): AskPage {
  const mentionIds = elementIds.slice(0, 3);
  const mentioned = new Set(mentionIds);
  const page = doc.pages.find((p) => p.id === pageId);
  const docAliases = buildDocAssetAliases(doc, pageId);
  const aliasByAsset = new Map(
    [...docAliases.entries()].map(([assetId, alias]) => [assetId, alias]),
  );

  const sections = orderedSectionsForPage(doc, pageId).map((section) => ({
    id: section.id,
    name: section.name,
    locked: isLockedSection(doc, section),
  }));

  const elements = doc.elements
    .filter((element) => {
      const section = doc.sections.find((s) => s.id === element.sectionId);
      if (!section) return false;
      return section.pageId === null || section.pageId === pageId;
    })
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((element) => {
      const layout = layoutFor(doc, element.id, view);
      const base = {
        id: element.id,
        name: element.name,
        type: element.type,
        sectionId: element.sectionId,
        locked: isLockedElement(doc, element),
        mentioned: mentioned.has(element.id),
        hidden: layout?.hidden ?? false,
        span: layout?.span,
        rows: layout?.rows,
      };

      if (element.type === "text") {
        const content = element.content as { text?: string; fontSize?: number };
        return {
          ...base,
          text: textSnippet(content.text ?? ""),
          fontSize: content.fontSize,
        };
      }

      if (element.type === "image") {
        const content = element.content as {
          alt?: string;
          assetId?: string | null;
        };
        const assetId = content.assetId ?? null;
        return {
          ...base,
          alt: content.alt ?? "",
          asset: assetId ? aliasByAsset.get(assetId) : undefined,
        };
      }

      return base;
    });

  const assets: Record<string, string> = {};
  for (const [assetId, alias] of docAliases.entries()) {
    assets[alias] = assetId;
  }

  return {
    pageId,
    title: page?.title ?? "Page",
    view,
    selection: mentionIds.length > 0 ? mentionIds[0]! : null,
    sections,
    elements,
    assets,
  };
}
