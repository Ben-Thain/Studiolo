import { describe, expect, it, vi } from "vitest";
import { applyCommand, layoutFor } from "@/editor/commands";
import { snapshotDoc } from "@/editor/changes";
import {
  beginHistoryGroup,
  createHistory,
  endHistoryGroup,
  extendHistoryGroup,
  pushHistory,
} from "@/editor/history";
import { mapAction } from "@/lib/ask/map";
import { toAskPage } from "@/lib/ask/page-view";
import { escapeMentionLabelHtml } from "@/components/sites/ask/ask-composer-field";
import { rivertonHomeDoc } from "../fixtures/riverton-home";

describe("audit 24 — moveToSection A4", () => {
  const projects = "5a000000-0000-4000-8000-000000000039";

  it("keeps desktop coords when moving on mobile breakpoint", () => {
    const heading = rivertonHomeDoc.elements.find(
      (item) => item.name === "Heading",
    )!;
    const beforeDesktop = layoutFor(rivertonHomeDoc, heading.id, "desktop")!;
    const moved = applyCommand(rivertonHomeDoc, {
      type: "moveToSection",
      elementId: heading.id,
      sectionId: projects,
      breakpoint: "mobile",
      col: 2,
      row: 5,
    });
    expect(layoutFor(moved.doc, heading.id, "desktop")).toMatchObject({
      col: beforeDesktop.col,
      row: beforeDesktop.row,
    });
    expect(layoutFor(moved.doc, heading.id, "mobile")).toMatchObject({
      col: 2,
      row: 5,
    });
  });
});

describe("audit 24 — history B2", () => {
  it("extendHistoryGroup pushes when groupHasEntry but past is empty", () => {
    const edit = applyCommand(rivertonHomeDoc, {
      type: "updateContent",
      elementId: rivertonHomeDoc.elements[0]!.id,
      content: { text: "x" },
    });
    let history = beginHistoryGroup(createHistory());
    history = { ...history, groupHasEntry: true, past: [] };
    history = extendHistoryGroup(history, edit.inverse);
    expect(history.past).toHaveLength(1);
  });

  it("endHistoryGroup clears groupHasEntry at depth zero", () => {
    let history = beginHistoryGroup(createHistory());
    history = { ...history, groupHasEntry: true };
    history = endHistoryGroup(history);
    expect(history.groupDepth).toBe(0);
    expect(history.groupHasEntry).toBe(false);
  });

  it("nested beginHistoryGroup keeps groupHasEntry", () => {
    const manual = applyCommand(rivertonHomeDoc, {
      type: "updateContent",
      elementId: rivertonHomeDoc.elements[0]!.id,
      content: { text: "manual" },
    });
    let history = pushHistory(createHistory(), manual.inverse);
    history = beginHistoryGroup(history);
    history = { ...history, groupHasEntry: true };
    history = beginHistoryGroup(history);
    expect(history.groupHasEntry).toBe(true);
  });
});

describe("audit 24 — amend A6 baseline", () => {
  it("distinguishes pre-command and post-command snapshots", () => {
    const doc = rivertonHomeDoc;
    const prevDoc = snapshotDoc(doc);
    const first = applyCommand(doc, {
      type: "updateContent",
      elementId: doc.elements[0]!.id,
      content: { text: "first" },
    });
    expect(prevDoc).not.toEqual(snapshotDoc(first.doc));
    const amendBaseline = prevDoc;
    const second = applyCommand(first.doc, {
      type: "updateContent",
      elementId: doc.elements[0]!.id,
      content: { text: "second" },
    });
    expect(amendBaseline).not.toEqual(snapshotDoc(second.doc));
  });
});

describe("audit 24 — setText N6", () => {
  it("preserves existing text styling", () => {
    const heading = rivertonHomeDoc.elements.find(
      (item) => item.type === "text",
    )!;
    const fontSize = Number(heading.content.fontSize ?? 18);
    const commands = mapAction(
      { a: "setText", id: heading.id, text: "Updated headline" },
      {
        page: toAskPage(rivertonHomeDoc, rivertonHomeDoc.pages[0]!.id, "desktop", []),
        view: "desktop",
        aliases: new Map(),
        attachmentAssetIds: new Map(),
        doc: rivertonHomeDoc,
        pageId: rivertonHomeDoc.pages[0]!.id,
      },
    );
    expect(commands[0]).toMatchObject({
      type: "updateContent",
      content: expect.objectContaining({
        text: "Updated headline",
        fontSize,
      }),
    });
  });
});

describe("audit 24 — mention escape N7", () => {
  it("escapes HTML in mention labels", () => {
    expect(escapeMentionLabelHtml(`<img onerror="x" src=x>`)).toBe(
      "&lt;img onerror=&quot;x&quot; src=x&gt;",
    );
  });
});

describe("audit 24 — submissions N2", () => {
  it("returns empty map for empty link id list without admin access", async () => {
    const { loadClientLinkDisplay } = await import(
      "@/app/(app)/sites/[siteId]/actions/submissions"
    );
    expect(await loadClientLinkDisplay("site", [])).toEqual({});
  });
});

/**
 * @vitest-environment jsdom
 */
describe("audit 24 — Ask controller N8/N9", () => {
  it("resetTurn clears lastDoneApplied", async () => {
    const { useAskController } = await import(
      "@/components/sites/ask/use-ask-controller"
    );
    const doc = {
      siteId: "site",
      revision: 1,
      pages: [],
      sections: [],
      elements: [],
      layouts: [],
    };
    const { renderHook } = await import("@testing-library/react");
    const { result } = renderHook(() =>
      useAskController({
        doc,
        getDoc: () => doc,
        getSaveStatus: () => "saved",
        beginUndoGroup: () => {},
        endUndoGroup: () => {},
        onAction: async () => {},
        onAsk: () => {},
        onNone: () => {},
      }),
    );
    result.current.resetTurn();
    expect(result.current.lastDoneApplied).toBe(0);
  });
});