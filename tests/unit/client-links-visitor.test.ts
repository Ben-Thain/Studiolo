import { describe, expect, it } from "vitest";
import { isCountableRequest, visitorHash } from "@/lib/client-links/visitor";

describe("visitorHash", () => {
  it("matches for the same day and differs for another day", () => {
    const a = visitorHash({
      salt: "salt",
      day: "2026-01-01",
      linkId: "link",
      ip: "1.2.3.4",
      ua: "Mozilla",
    });
    const b = visitorHash({
      salt: "salt",
      day: "2026-01-01",
      linkId: "link",
      ip: "1.2.3.4",
      ua: "Mozilla",
    });
    const c = visitorHash({
      salt: "salt",
      day: "2026-01-02",
      linkId: "link",
      ip: "1.2.3.4",
      ua: "Mozilla",
    });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toContain("1.2.3.4");
  });
});

describe("isCountableRequest", () => {
  it("rejects bots and HEAD", () => {
    expect(
      isCountableRequest(
        new Headers({
          "user-agent": "Twitterbot/1.0",
          "x-studiolo-method": "GET",
        }),
      ),
    ).toBe(false);
    expect(
      isCountableRequest(new Headers({ "x-studiolo-method": "HEAD" })),
    ).toBe(false);
  });
});
