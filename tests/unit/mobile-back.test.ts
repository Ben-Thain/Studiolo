import { describe, expect, it } from "vitest";
import {
  homeMobileSwipeBackHref,
  siteMobileSwipeBackHref,
} from "@/lib/navigation/mobile-back";

const siteId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";

describe("siteMobileSwipeBackHref", () => {
  it("returns sites list from a site preview root", () => {
    expect(siteMobileSwipeBackHref(`/sites/${siteId}`, siteId)).toBe("/sites");
  });

  it("returns clients hub from an enquiry detail", () => {
    expect(
      siteMobileSwipeBackHref(
        `/sites/${siteId}/clients/enquiries/room-1`,
        siteId,
      ),
    ).toBe(`/sites/${siteId}/clients`);
  });
});

describe("homeMobileSwipeBackHref", () => {
  it("returns null on the sites list", () => {
    expect(homeMobileSwipeBackHref("/sites")).toBeNull();
  });

  it("returns sites from account", () => {
    expect(homeMobileSwipeBackHref("/account")).toBe("/sites");
  });
});