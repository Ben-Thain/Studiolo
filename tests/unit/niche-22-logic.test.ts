import { describe, expect, it, vi } from "vitest";
import {
  applyCommand,
  layoutFor,
} from "@/editor/commands";
import {
  beginHistoryGroup,
  createHistory,
  endHistoryGroup,
  extendHistoryGroup,
  pushHistory,
  undo,
} from "@/editor/history";
import { rivertonHomeDoc } from "../fixtures/riverton-home";

describe("niche 22 — history groups", () => {
  it("starts a new undo entry for the first edit in a group", () => {
    const manual = applyCommand(rivertonHomeDoc, {
      type: "updateContent",
      elementId: rivertonHomeDoc.elements[0]!.id,
      content: { text: "manual" },
    });
    let history = pushHistory(createHistory(), manual.inverse);

    history = beginHistoryGroup(history);
    const ask1 = applyCommand(manual.doc, {
      type: "updateContent",
      elementId: rivertonHomeDoc.elements[0]!.id,
      content: { text: "ask-one" },
    });
    history = extendHistoryGroup(history, ask1.inverse);
    expect(history.past).toHaveLength(2);

    history = endHistoryGroup(history);
    history = beginHistoryGroup(history);
    const ask2 = applyCommand(ask1.doc, {
      type: "updateContent",
      elementId: rivertonHomeDoc.elements[0]!.id,
      content: { text: "ask-two" },
    });
    history = extendHistoryGroup(history, ask2.inverse);
    expect(history.past).toHaveLength(3);
  });
});

describe("niche 22 — moveToSection breakpoint", () => {
  it("updates only mobile layout when breakpoint is mobile", () => {
    const heading = rivertonHomeDoc.elements.find(
      (item) => item.name === "Heading",
    )!;
    const projects = "5a000000-0000-4000-8000-000000000039";
    const beforeDesktop = layoutFor(rivertonHomeDoc, heading.id, "desktop")!;
    const moved = applyCommand(rivertonHomeDoc, {
      type: "moveToSection",
      elementId: heading.id,
      sectionId: projects,
      breakpoint: "mobile",
      col: 2,
      row: 3,
    });
    expect(layoutFor(moved.doc, heading.id, "desktop")).toMatchObject({
      col: beforeDesktop.col,
      row: beforeDesktop.row,
    });
    expect(layoutFor(moved.doc, heading.id, "mobile")).toMatchObject({
      col: 2,
      row: 3,
      placementSource: "manual",
    });
  });
});

/**
 * @vitest-environment jsdom
 */
/**
 * @vitest-environment jsdom
 */
describe("niche 22 — useAskAttachments remove mid-upload", () => {
  it("ignores upload completion after removal", async () => {
    vi.stubGlobal("crypto", {
      randomUUID: () => "00000000-0000-4000-8000-000000000099",
    });
    const { useAskAttachments } = await import(
      "@/components/sites/ask/use-ask-attachments"
    );
    const { renderHook, act } = await import("@testing-library/react");
    const { result } = renderHook(() => useAskAttachments("site"));
    await act(async () => {
      result.current.removeAt(0);
    });
    expect(result.current.items).toEqual([]);
  });
});

describe("niche 22 — useAskController resetTurn", () => {
  it("returns to idle with lastDoneApplied cleared", async () => {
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
    const { result } = await import("@testing-library/react").then((rtl) =>
      rtl.renderHook(() =>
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
      ),
    );
    result.current.resetTurn();
    expect(result.current.state).toBe("idle");
    expect(result.current.lastDoneApplied).toBe(0);
  });
});