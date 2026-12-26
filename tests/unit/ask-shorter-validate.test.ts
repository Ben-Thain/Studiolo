import { describe, expect, it } from "vitest";
import { buildDocAssetAliases } from "@/lib/ask/assets";
import { toAskPage } from "@/lib/ask/page-view";
import { validateParsedAction } from "@/lib/ask/validate";
import { rivertonHomeDoc, RIVERTON_HOME } from "../fixtures/riverton-home";

describe("ask shorter on riverton", () => {
  it("validates stub setText target", () => {
    const page = toAskPage(rivertonHomeDoc, RIVERTON_HOME, "desktop", null);
    const text = page.elements.find((e) => e.type === "text" && !e.locked);
    expect(text).toBeTruthy();
    const ctx = {
      page,
      view: "desktop" as const,
      aliases: buildDocAssetAliases(rivertonHomeDoc, RIVERTON_HOME),
      attachmentAssetIds: new Map<string, string>(),
    };
    const result = validateParsedAction(
      {
        a: "setText",
        id: text!.id,
        text: "A shorter line for visitors.",
        why: "Shorten the intro",
      },
      ctx,
    );
    expect(result).toEqual({ ok: true, action: expect.any(Object) });
  });
});
