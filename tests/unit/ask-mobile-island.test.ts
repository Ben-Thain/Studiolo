import { describe, expect, it } from "vitest";
import {
  mobileIslandRubberBandOffset,
  shouldCollapseMobileIslandSwipe,
  MOBILE_ISLAND_SWIPE_COLLAPSE_PX,
} from "@/lib/ask/mobile-island-gesture";
import { resolveMobileIslandPhase } from "@/lib/ask/mobile-island-state";
import {
  mobileIslandBottomWithKeyboard,
  visualViewportKeyboardLiftPx,
} from "@/lib/ask/mobile-visual-viewport";

describe("mobile island state machine", () => {
  it("prefers working and done phases over expanded UI", () => {
    expect(
      resolveMobileIslandPhase({
        uiExpanded: true,
        state: "streaming",
        lastDoneApplied: 0,
        error: null,
      }),
    ).toBe("working");
    expect(
      resolveMobileIslandPhase({
        uiExpanded: true,
        state: "done",
        lastDoneApplied: 2,
        error: null,
      }),
    ).toBe("done");
  });

  it("shows expanded only when idle and ui expanded", () => {
    expect(
      resolveMobileIslandPhase({
        uiExpanded: true,
        state: "idle",
        lastDoneApplied: 0,
        error: null,
      }),
    ).toBe("expanded");
    expect(
      resolveMobileIslandPhase({
        uiExpanded: false,
        state: "idle",
        lastDoneApplied: 0,
        error: null,
      }),
    ).toBe("resting");
  });

  it("surfaces inline error phase", () => {
    expect(
      resolveMobileIslandPhase({
        uiExpanded: false,
        state: "error",
        lastDoneApplied: 0,
        error: "Nope",
      }),
    ).toBe("error");
  });
});

describe("mobile island swipe helpers", () => {
  it("tracks downward swipe and rubber-bands upward pull", () => {
    expect(mobileIslandRubberBandOffset(20)).toBe(20);
    expect(mobileIslandRubberBandOffset(-8)).toBeCloseTo(-1.76);
    expect(mobileIslandRubberBandOffset(-200)).toBe(-24);
  });

  it("collapses past threshold or on fast flick", () => {
    expect(
      shouldCollapseMobileIslandSwipe(
        MOBILE_ISLAND_SWIPE_COLLAPSE_PX - 1,
        0,
      ),
    ).toBe(false);
    expect(
      shouldCollapseMobileIslandSwipe(MOBILE_ISLAND_SWIPE_COLLAPSE_PX, 0),
    ).toBe(true);
    expect(shouldCollapseMobileIslandSwipe(20, 1.5)).toBe(true);
  });
});

describe("visualViewport keyboard lift", () => {
  it("returns zero when keyboard is closed", () => {
    expect(
      visualViewportKeyboardLiftPx(800, { height: 800, offsetTop: 0 }),
    ).toBe(0);
  });

  it("measures covered layout pixels when keyboard is open", () => {
    expect(
      visualViewportKeyboardLiftPx(800, { height: 500, offsetTop: 100 }),
    ).toBe(200);
  });

  it("adds clearance above the keyboard to the island bottom", () => {
    expect(mobileIslandBottomWithKeyboard("12px", 0)).toBe("12px");
    expect(mobileIslandBottomWithKeyboard("12px", 120, 12)).toBe(
      "calc(12px + 132px)",
    );
  });
});