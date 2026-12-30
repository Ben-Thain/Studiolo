import type { Transition } from "motion/react";

import { mobileHaptic } from "./haptics";

/** Sheets, customiser, and sheet drag-back — no visible bounce. */
export const SHEET_SPRING: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 39,
  mass: 1,
};

/** Push, back, and swipe completion — pass release velocity when available. */
export const NAV_SPRING: Transition = {
  type: "spring",
  stiffness: 360,
  damping: 38,
  mass: 1,
};

/** Tabs, toggles, and small selections. */
export const SNAP_SPRING: Transition = {
  type: "spring",
  stiffness: 500,
  damping: 45,
  mass: 1,
};

/** Bloub open pop — scale 0.96 → 1. */
export const POP_SPRING: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 1,
};

export const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

export const MOTION_MS = {
  pressDown: 0.1,
  pressRelease: 0.18,
  fadeIn: 0.16,
  fadeOut: 0.12,
  tabCrossfade: 0.18,
  backdropScale: 0.35,
  reducedFade: 0.12,
} as const;

/** @deprecated Use SHEET_SPRING */
export const IOS_SHEET_SPRING = SHEET_SPRING;

/** @deprecated Use NAV_SPRING */
export const IOS_SNAPPY_SPRING = NAV_SPRING;

/** @deprecated Use SNAP_SPRING */
export const IOS_TAB_SPRING = SNAP_SPRING;

export const IOS_STAGGER_CHILDREN_S = 0.025;

export const MOBILE_LIST_STAGGER_MAX_ROWS = 6;
export const MOBILE_LIST_STAGGER_MAX_DELAY_S = 0.12;
export const MOBILE_LIST_STAGGER_STEP_S = 0.022;

export const MOBILE_SCROLL_BOTTOM_PAD =
  "pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))]";

/** Light tap haptic where supported (no-op on unsupported browsers). */
export function iosTapHaptic(ms = 10) {
  mobileHaptic(ms);
}