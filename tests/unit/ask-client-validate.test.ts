import { describe, expect, it } from "vitest";
import { buildDocAssetAliases } from "@/lib/ask/assets";
import { toAskPage } from "@/lib/ask/page-view";
import { validateParsedAction } from "@/lib/ask/validate";
import {
  RIVERTON_HOME,
  rivertonHomeDoc,
} from "../fixtures/riverton-home";

describe("ask client validate (riverton)", () => {
  it("accepts the stub shorter line on the first text element", () => {
    const page = toAskPage(rivertonHomeDoc, RIVERTON_HOME, "desktop", null);
    const text = page.elements.find((e) => e.type === "text" && !e.locked);
    expect(text).toBeTruthy();
    const action = {
      a: "setText" as const,
      id: text!.id,
      text: "A shorter line for visitors.",
      why: "Shorten the intro",
    };
    const ctx = {
      page,
      view: "desktop" as const,
      aliases: buildDocAssetAliases(rivertonHomeDoc, RIVERTON_HOME),
      attachmentAssetIds: new Map<string, string>(),
    };
    const validated = validateParsedAction(action, ctx);
    expect(validated.ok).toBe(true);
  });
});