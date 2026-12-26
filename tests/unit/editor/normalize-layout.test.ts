import { describe, expect, it } from "vitest";
import { legacy12To96 } from "@/editor/grid";
import {
  isLegacy12GridPlacement,
  normalizeLegacyGridLayout,
} from "@/editor/normalize-layout";
import type { ElementLayout } from "@/editor/types";

function layout(
  partial: Partial<ElementLayout> & Pick<ElementLayout, "col" | "span">,
): ElementLayout {
  return {
    id: "l",
    elementId: "e",
    breakpoint: "desktop",
    row: 1,
    rows: 4,
    hidden: false,
    placementSource: "manual",
    z: 0,
    ...partial,
  };
}

describe("normalizeLegacyGridLayout", () => {
  it("converts Riverton hero image from 12-col units to 96-col", () => {
    const raw = layout({ col: 7, span: 6 });
    expect(isLegacy12GridPlacement(raw)).toBe(true);
    const normalized = normalizeLegacyGridLayout(raw);
    const expected = legacy12To96({ col: 7, span: 6 });
    expect(normalized.col).toBe(expected.col);
    expect(normalized.span).toBe(expected.span);
    expect(normalized.span).toBeGreaterThan(40);
  });

  it("leaves an already-wide 96-col placement alone", () => {
    const wide = layout({ col: 49, span: 48 });
    expect(normalizeLegacyGridLayout(wide)).toEqual(wide);
  });
});