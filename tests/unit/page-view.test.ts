import { describe, expect, it } from "vitest";
import { shouldCountPageView } from "@/lib/publish/page-view";

describe("shouldCountPageView", () => {
  it("skips RSC flights and router prefetches", () => {
    expect(shouldCountPageView(new Headers())).toBe(true);
    expect(shouldCountPageView(new Headers({ RSC: "1" }))).toBe(false);
    expect(
      shouldCountPageView(new Headers({ "Next-Router-Prefetch": "1" })),
    ).toBe(false);
  });
});
