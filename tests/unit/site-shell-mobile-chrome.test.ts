import { describe, expect, it } from "vitest";
import {
  SITE_MOBILE_TAB_BAR_HEIGHT_PX,
  siteMobileFloatingBottomCss,
  siteMobileTabBarInsetCss,
} from "@/lib/site-shell/mobile-chrome";

describe("site mobile chrome helpers", () => {
  it("reports tab bar inset with and without the bar", () => {
    expect(siteMobileTabBarInsetCss(true)).toBe(
      `calc(${SITE_MOBILE_TAB_BAR_HEIGHT_PX}px + env(safe-area-inset-bottom, 0px))`,
    );
    expect(siteMobileTabBarInsetCss(false)).toBe(
      "env(safe-area-inset-bottom, 0px)",
    );
  });

  it("offsets floating controls above the tab bar", () => {
    expect(siteMobileFloatingBottomCss(true, 12)).toBe(
      `calc(${SITE_MOBILE_TAB_BAR_HEIGHT_PX + 12}px + env(safe-area-inset-bottom, 0px))`,
    );
    expect(siteMobileFloatingBottomCss(false, 8)).toBe(
      "calc(8px + env(safe-area-inset-bottom, 0px))",
    );
  });
});