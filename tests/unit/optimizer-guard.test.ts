import { describe, expect, it } from "vitest";
import { rejectsNextImageSource } from "@/lib/publish/optimizer-guard";

const origin = "http://127.0.0.1:3000";

describe("rejectsNextImageSource", () => {
  it.each([
    "/api/assets/publish/asset",
    "/api/./assets/publish/asset",
    "/api/x/../assets/publish/asset",
    "/api/as%09sets/publish/asset",
    "/api\\assets\\publish\\asset",
    "/s/north-light",
  ])("rejects %s", (src) => {
    expect(rejectsNextImageSource(src, origin)).toBe(true);
  });

  it("rejects absolute asset URLs", () => {
    expect(
      rejectsNextImageSource("http://127.0.0.1:3000/api/assets/a/b", origin),
    ).toBe(true);
  });

  it("allows unrelated local paths", () => {
    expect(rejectsNextImageSource("/templates/still/hero.jpg", origin)).toBe(
      false,
    );
  });
});
