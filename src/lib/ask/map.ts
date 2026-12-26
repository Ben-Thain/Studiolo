import { parseTextContent } from "@/editor/content";
import { defaultContent, layoutFor } from "@/editor/commands";
import { orderedSectionsForPage } from "@/editor/section-order";
import type { EditorCommand } from "@/editor/command-types";
import type { EditorDoc } from "@/editor/types";
import { resolveAssetAlias } from "./assets";
import type { AskAction } from "./schema";
import type { AskView, ValidateContext } from "./types";

export type MapActionContext = ValidateContext & {
  doc: EditorDoc;
  pageId: string;
};

function resolveAsset(ctx: MapActionContext, alias: string): string | null {
  return resolveAssetAlias(alias, ctx.aliases, ctx.attachmentAssetIds);
}

function neighbourSectionOrder(
  doc: EditorDoc,
  pageId: string,
  sectionId: string,
  after?: string,
  before?: string,
): number | null {
  const sections = orderedSectionsForPage(doc, pageId).filter(
    (s) => s.name !== "Header",
  );
  const target = sections.find((s) => s.id === sectionId);
  if (!target) return null;
  if (after) {
    const anchor = sections.find((s) => s.id === after);
    if (!anchor) return null;
    const next = sections.filter((s) => s.sortOrder > anchor.sortOrder);
    return next[0]?.sortOrder ?? anchor.sortOrder + 1;
  }
  if (before) {
    const anchor = sections.find((s) => s.id === before);
    if (!anchor) return null;
    return anchor.sortOrder;
  }
  return null;
}

export function mapAction(
  action: AskAction,
  ctx: MapActionContext,
): EditorCommand[] {
  const view: AskView = ctx.view;
  switch (action.a) {
    case "setText": {
      const element = ctx.doc.elements.find((item) => item.id === action.id);
      const base =
        element?.type === "text"
          ? { ...element.content }
          : { ...defaultContent("text") };
      return [
        {
          type: "updateContent",
          elementId: action.id,
          content: parseTextContent({
            ...base,
            text: action.text,
          }),
        },
      ];
    }
    case "setImage": {
      const assetId = resolveAsset(ctx, action.asset);
      if (!assetId) return [];
      return [
        {
          type: "updateContent",
          elementId: action.id,
          content: { assetId, alt: action.alt },
        },
      ];
    }
    case "hide":
      return [
        {
          type: "setHidden",
          elementId: action.id,
          breakpoint: view,
          hidden: true,
        },
      ];
    case "show":
      return [
        {
          type: "setHidden",
          elementId: action.id,
          breakpoint: view,
          hidden: false,
        },
      ];
    case "setSize": {
      const layout = layoutFor(ctx.doc, action.id, view);
      if (!layout) return [];
      return [
        {
          type: "resize",
          elementId: action.id,
          breakpoint: view,
          col: layout.col,
          row: layout.row,
          span: action.span ?? layout.span,
          rows: action.rows ?? layout.rows,
        },
      ];
    }
    case "swap": {
      const a = layoutFor(ctx.doc, action.id, view);
      const b = layoutFor(ctx.doc, action.with, view);
      if (!a || !b) return [];
      return [
        {
          type: "move",
          elementId: action.id,
          breakpoint: view,
          col: b.col,
          row: b.row,
        },
        {
          type: "move",
          elementId: action.with,
          breakpoint: view,
          col: a.col,
          row: a.row,
        },
      ];
    }
    case "moveSection": {
      const sortOrder = neighbourSectionOrder(
        ctx.doc,
        ctx.pageId,
        action.id,
        action.after,
        action.before,
      );
      if (sortOrder === null) return [];
      return [{ type: "reorderSection", sectionId: action.id, sortOrder }];
    }
    case "addText":
      return [
        {
          type: "addElement",
          sectionId: action.section,
          elementType: "text",
          pageId: ctx.pageId,
          content: parseTextContent({
            ...defaultContent("text"),
            text: action.text,
          }),
        },
      ];
    case "addImage": {
      const assetId = resolveAsset(ctx, action.asset);
      if (!assetId) return [];
      return [
        {
          type: "addElement",
          sectionId: action.section,
          elementType: "image",
          pageId: ctx.pageId,
          content: {
            ...defaultContent("image"),
            assetId,
            alt: action.alt,
          },
        },
      ];
    }
    case "addSection": {
      const sections = orderedSectionsForPage(ctx.doc, ctx.pageId);
      let sortOrder = Math.max(-1, ...sections.map((s) => s.sortOrder)) + 1;
      if (action.after) {
        const anchor = sections.find((s) => s.id === action.after);
        if (anchor) sortOrder = anchor.sortOrder + 1;
      }
      return [
        {
          type: "addSection",
          pageId: ctx.pageId,
          name: action.name,
          sortOrder,
        },
      ];
    }
    case "ask":
    case "none":
      return [];
    default:
      return [];
  }
}
