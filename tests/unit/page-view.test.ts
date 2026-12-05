import { describe, expect, it } from "vitest";
import { shouldCountPageView } from "@/lib/publish/page-view";

describe("shouldCountPageView", () => {
  it("counts a plain GET and skips flights, prefetches and HEAD", () => {
    expect(shouldCountPageView(new Headers())).toBe(true);
    expect(shouldCountPageView(new Headers({ RSC: "1" }))).toBe(false);
    expect(
      shouldCountPageView(new Headers({ "Next-Router-Prefetch": "1" })),
    ).toBe(false);
    expect(
      shouldCountPageView(new Headers({ "x-studiolo-method": "HEAD" })),
    ).toBe(false);
    expect(shouldCountPageView(new Headers({ Purpose: "prefetch" }))).toBe(
      false,
    );
    expect(
      shouldCountPageView(new Headers({ "Sec-Purpose": "prefetch;prerender" })),
    ).toBe(false);
    expect(
      shouldCountPageView(
        new Headers({
          "Next-Router-Prefetch": "1",
          "x-studiolo-method": "GET",
        }),
      ),
    ).toBe(false);
    expect(
      shouldCountPageView(new Headers({ "Next-Router-Segment-Prefetch": "1" })),
    ).toBe(false);
  });
});
