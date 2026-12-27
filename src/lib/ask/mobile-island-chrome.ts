import { siteMobileFloatingBottomCss } from "@/lib/site-shell/mobile-chrome";

/** Block action bar (~48px) + its floating offset (8px). */
const BLOCK_ACTION_BAR_STACK_PX = 64;

export function mobileAskIslandBaseBottomCss(options: {
  tabBarVisible: boolean;
  blockActionBarVisible: boolean;
}): string {
  if (options.blockActionBarVisible) {
    return `calc(${BLOCK_ACTION_BAR_STACK_PX}px + env(safe-area-inset-bottom, 0px))`;
  }
  return siteMobileFloatingBottomCss(options.tabBarVisible, 12);
}