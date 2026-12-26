import { describe, expect, it } from "vitest";
import { rivertonHomeDoc } from "../fixtures/riverton-home";
import { toAskPage } from "@/lib/ask/page-view";
import { buildDocAssetAliases } from "@/lib/ask/assets";
import { validateParsedAction } from "@/lib/ask/validate";

describe("validateParsedAction", () => {
  it("drops edits that target locked header items", () => {
    const pageId = rivertonHomeDoc.pages[0]!.id;
    const page = toAskPage(rivertonHomeDoc, pageId, "desktop", null);
    const headerEl = page.elements.find((e) => e.locked);
    expect(headerEl).toBeTruthy();
    const ctx = {
      page,
      view: "desktop" as const,
      aliases: buildDocAssetAliases(rivertonHomeDoc, pageId),
      attachmentAssetIds: new Map<string, string>(),
    };
    const result = validateParsedAction(
      {
        a: "setText",
        id: headerEl!.id,
        text: "Hacked",
        why: "nope",
      },
      ctx,
    );
    expect(result.ok).toBe(false);
  });
});
