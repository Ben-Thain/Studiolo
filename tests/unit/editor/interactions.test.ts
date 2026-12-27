/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import {
  actionPillPlacement,
  canvasBlockLabel,
  escDismissTarget,
  nudgeGridStep,
  shouldHandleCanvasKeyboard,
  shouldSelectBlockOnTouchEnd,
  touchSelectionSample,
} from "@/lib/editor/interactions";
import type { EditorElement } from "@/editor/types";

function element(
  partial: Partial<EditorElement> & Pick<EditorElement, "type">,
): EditorElement {
  return {
    id: "e1",
    pageId: "p1",
    sectionId: "s1",
    name: partial.name ?? "Block",
    sortOrder: 0,
    content: partial.content ?? {},
    ...partial,
  } as EditorElement;
}

describe("canvasBlockLabel", () => {
  it("maps element types to hover labels", () => {
    expect(canvasBlockLabel(element({ type: "image" }))).toBe("Photo");
    expect(canvasBlockLabel(element({ type: "form" }))).toBe("Form");
    expect(
      canvasBlockLabel(
        element({
          type: "text",
          content: { text: "Hi", fontSize: 48 },
        }),
      ),
    ).toBe("Heading");
    expect(
      canvasBlockLabel(
        element({ type: "text", name: "CTA Button", content: { text: "Go" } }),
      ),
    ).toBe("Button");
  });
});

describe("keyboard helpers", () => {
  it("nudges by 1 or 3 grid units", () => {
    expect(nudgeGridStep(false)).toBe(1);
    expect(nudgeGridStep(true)).toBe(3);
  });

  it("steps Esc dismissal in order", () => {
    expect(
      escDismissTarget({ editingId: "a", selectedId: "a" }),
    ).toBe("editing");
    expect(escDismissTarget({ editingId: null, selectedId: "a" })).toBe(
      "selection",
    );
    expect(escDismissTarget({ editingId: null, selectedId: null })).toBe(
      "none",
    );
  });

  it("ignores canvas shortcuts when Ask dock is focused", () => {
    const dock = document.createElement("form");
    dock.setAttribute("data-ask-dock", "");
    const textarea = document.createElement("textarea");
    dock.append(textarea);
    document.body.append(dock);
    textarea.focus();
    expect(shouldHandleCanvasKeyboard(document.activeElement)).toBe(false);
    dock.remove();
  });
});

describe("touch canvas selection", () => {
  it("ignores mouse pointers for touch guard", () => {
    expect(
      touchSelectionSample(
        {
          pointerType: "mouse",
          pointerId: 1,
          clientX: 0,
          clientY: 0,
        },
        0,
      ),
    ).toBeNull();
  });
});

describe("actionPillPlacement", () => {
  it("flips below when the block is near the top edge", () => {
    expect(actionPillPlacement({ blockTopPx: 12 })).toBe("below");
    expect(actionPillPlacement({ blockTopPx: 80 })).toBe("above");
  });
});