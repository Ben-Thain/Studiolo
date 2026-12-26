import { describe, expect, it } from "vitest";
import {
  isViewBotUserAgent,
  isViewPrefetchRequest,
  viewRateBucket,
} from "@/lib/publish/views-request";

describe("isViewBotUserAgent", () => {
  it("matches common bots and crawlers", () => {
    expect(isViewBotUserAgent("Mozilla/Googlebot")).toBe(true);
    expect(isViewBotUserAgent("Twitterbot/1.0")).toBe(true);
    expect(isViewBotUserAgent("HeadlessChrome/120")).toBe(true);
    expect(isViewBotUserAgent("Lighthouse")).toBe(true);
  });

  it("allows normal browsers", () => {
    expect(
      isViewBotUserAgent(
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
      ),
    ).toBe(false);
  });
});

describe("isViewPrefetchRequest", () => {
  it("detects prefetch purpose headers", () => {
    expect(
      isViewPrefetchRequest(new Headers({ "Sec-Purpose": "prefetch" })),
    ).toBe(true);
    expect(isViewPrefetchRequest(new Headers({ Purpose: "prefetch" }))).toBe(
      true,
    );
    expect(
      isViewPrefetchRequest(
        new Headers({ "Sec-Purpose": "prefetch;prerender" }),
      ),
    ).toBe(true);
  });

  it("allows normal navigations", () => {
    expect(isViewPrefetchRequest(new Headers())).toBe(false);
  });
});

describe("viewRateBucket", () => {
  it("hashes ip, site and salt", () => {
    const a = viewRateBucket("1.2.3.4", "site-id", "salt");
    const b = viewRateBucket("1.2.3.4", "site-id", "salt");
    const c = viewRateBucket("1.2.3.5", "site-id", "salt");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).toMatch(/^[a-f0-9]{64}$/);
  });
});