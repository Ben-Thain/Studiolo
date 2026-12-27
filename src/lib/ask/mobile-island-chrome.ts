import { siteMobileFloatingBottomCss } from "@/lib/site-shell/mobile-chrome";

export function mobileAskIslandBaseBottomCss(options: {
  tabBarVisible: boolean;
}): string {
  return siteMobileFloatingBottomCss(options.tabBarVisible, 12);
}