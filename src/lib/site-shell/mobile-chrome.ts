/** Visible tab bar chrome height (excluding safe-area). */
/** Floating pill tab bar + bottom margin (excluding safe-area). */
export const SITE_MOBILE_TAB_BAR_HEIGHT_PX = 72;

export function siteMobileTabBarInsetCss(tabBarVisible: boolean): string {
  if (!tabBarVisible) {
    return "env(safe-area-inset-bottom, 0px)";
  }
  return `calc(${SITE_MOBILE_TAB_BAR_HEIGHT_PX}px + env(safe-area-inset-bottom, 0px))`;
}

export function siteMobileFloatingBottomCss(
  tabBarVisible: boolean,
  extraPx = 8,
): string {
  const base = tabBarVisible
    ? `${SITE_MOBILE_TAB_BAR_HEIGHT_PX + extraPx}px`
    : `${extraPx}px`;
  return `calc(${base} + env(safe-area-inset-bottom, 0px))`;
}