import { describe, expect, it } from "vitest";
import { parseSiteSnapshot } from "@/lib/publish/parse-snapshot";

describe("parseSiteSnapshot", () => {
  it("parses a minimal seed snapshot when the site row supplies slug and id", () => {
    const snapshot = parseSiteSnapshot(
      { version: 1, pages: [] },
      { slug: "riverton-house", id: "5a000000-0000-4000-8000-000000000011" },
    );
    expect(snapshot).toMatchObject({
      v: 1,
      slug: "riverton-house",
      siteId: "5a000000-0000-4000-8000-000000000011",
      pages: [],
    });
  });
});
