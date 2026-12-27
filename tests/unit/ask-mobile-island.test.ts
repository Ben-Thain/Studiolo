/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import {
  mobileIslandRubberBandOffset,
  shouldCollapseMobileIslandSwipe,
  MOBILE_ISLAND_SWIPE_COLLAPSE_PX,
} from "@/lib/ask/mobile-island-gesture";
import { resolveMobileIslandPhase } from "@/lib/ask/mobile-island-state";
import { MOBILE_ASK_STARTER_CHIPS } from "@/lib/ask/mobile-starter-chips";
import {
  isCanvasBackgroundTarget,
  shouldSelectBlockOnTouchEnd,
  TOUCH_SELECT_MAX_TRAVEL_PX,
  touchSelectionSample,
} from "@/lib/editor/interactions";
import { visualViewportKeyboardLiftPx } from "@/lib/ask/mobile-visual-viewport";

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

});

describe("mobile ask starter chips", () => {
  it("ships three complete prompts for one-tap send", () => {
    expect(MOBILE_ASK_STARTER_CHIPS).toHaveLength(3);
    for (const chip of MOBILE_ASK_STARTER_CHIPS) {
      expect(chip.prompt.trim().length).toBeGreaterThan(10);
    }
  });
});

describe("mobile touch selection guard", () => {
  it("defers block select until touch end with little travel and no scroll", () => {
    const sample = touchSelectionSample(
      {
        pointerType: "touch",
        pointerId: 1,
        clientX: 10,
        clientY: 10,
      },
      100,
    );
    expect(sample).not.toBeNull();
    expect(
      shouldSelectBlockOnTouchEnd(
        sample!,
        { pointerId: 1, clientX: 12, clientY: 11 },
        100,
      ),
    ).toBe(true);
    expect(
      shouldSelectBlockOnTouchEnd(
        sample!,
        {
          pointerId: 1,
          clientX: 10 + TOUCH_SELECT_MAX_TRAVEL_PX,
          clientY: 10,
        },
        100,
      ),
    ).toBe(false);
    expect(
      shouldSelectBlockOnTouchEnd(
        sample!,
        { pointerId: 1, clientX: 11, clientY: 11 },
        140,
      ),
    ).toBe(false);
  });

  it("treats canvas and section padding as background taps", () => {
    const canvas = document.createElement("div");
    canvas.setAttribute("data-editor-canvas", "");
    const section = document.createElement("div");
    section.setAttribute("data-section-id", "s1");
    expect(isCanvasBackgroundTarget(canvas, canvas)).toBe(true);
    expect(isCanvasBackgroundTarget(section, section)).toBe(true);
    expect(isCanvasBackgroundTarget(document.createElement("span"), canvas)).toBe(
      false,
    );
  });
});