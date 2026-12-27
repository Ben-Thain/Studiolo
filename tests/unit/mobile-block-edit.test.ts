import { describe, expect, it } from "vitest";
import { rivertonHomeDoc } from "../fixtures/riverton-home";
import {
  mobileBlockEditTitle,
  mobileEditSheetShouldOpen,
  parseMobileBlockLink,
} from "@/lib/editor/mobile-block-edit";
import { mobileEditSheetOpenForSelection } from "@/lib/ask/mobile-island-state";

describe("mobile block edit helpers", () => {
  it("labels block types for sheet headers", () => {
    const heading = rivertonHomeDoc.elements.find((e) => e.name === "Intro")!;
    expect(mobileBlockEditTitle(heading)).toBe("Text");
    const hero = rivertonHomeDoc.elements.find((e) => e.name === "Hero image")!;
    expect(mobileBlockEditTitle(hero)).toBe("Photo");
  });

  it("opens the edit sheet only for mobile touch taps", () => {
    expect(mobileEditSheetShouldOpen("mobile", "touch")).toBe(true);
    expect(mobileEditSheetShouldOpen("mobile", "mouse")).toBe(false);
    expect(mobileEditSheetShouldOpen("desktop", "touch")).toBe(false);
  });

  it("parses link values like the inspector", () => {
    expect(parseMobileBlockLink("hello@studiolo.test")).toEqual({
      kind: "email",
      value: "hello@studiolo.test",
    });
    expect(parseMobileBlockLink("https://studiolo.test")).toEqual({
      kind: "url",
      value: "https://studiolo.test",
    });
    expect(parseMobileBlockLink("contact")).toEqual({
      kind: "page",
      value: "contact",
    });
    expect(parseMobileBlockLink("")).toBeNull();
  });

  it("tracks edit sheet open state instead of block action bar", () => {
    expect(
      mobileEditSheetOpenForSelection({ hasSelection: true, sheetOpen: true }),
    ).toBe(true);
    expect(
      mobileEditSheetOpenForSelection({ hasSelection: false, sheetOpen: true }),
    ).toBe(false);
  });
});