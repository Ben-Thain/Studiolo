import { describe, expect, it } from "vitest";
import { normalizeBloubPrefs } from "@/lib/agent/prefs";
import { BLOUB_DEFAULT_COLOR, BLOUB_DEFAULT_SHAPE } from "@/lib/agent/copy";

describe("Bloub prefs", () => {
  it("falls back to tangerine circle", () => {
    expect(normalizeBloubPrefs({})).toEqual({
      color: BLOUB_DEFAULT_COLOR,
      shape: BLOUB_DEFAULT_SHAPE,
    });
  });

  it("accepts a custom hex and known shape", () => {
    expect(
      normalizeBloubPrefs({ color: "#3b93f0", shape: "ghost" }),
    ).toEqual({
      color: "#3B93F0",
      shape: "ghost",
    });
  });
});
