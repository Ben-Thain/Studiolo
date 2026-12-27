import type { Transition } from "motion/react";

/** Snappy iOS-like spring — minimal overshoot. */
export const IOS_SNAPPY_SPRING: Transition = {
  type: "spring",
  stiffness: 460,
  damping: 36,
  mass: 0.8,
};

export const IOS_SHEET_SPRING: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 34,
  mass: 0.85,
};

export const IOS_TAB_SPRING: Transition = {
  type: "spring",
  stiffness: 480,
  damping: 38,
  mass: 0.8,
};

export const IOS_STAGGER_CHILDREN_S = 0.025;

import { mobileHaptic } from "./haptics";

/** Light tap haptic where supported (no-op on unsupported browsers). */
export function iosTapHaptic(ms = 10) {
  mobileHaptic(ms);
}

export const MOBILE_SCROLL_BOTTOM_PAD =
  "pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))]";