/** Inter-only typography for published sites. No editor imports. */

const MOBILE_FONT_SIZE: Record<number, number> = {
  108: 64,
  96: 48,
  80: 48,
  64: 40,
  48: 32,
  40: 28,
  32: 24,
  28: 24,
};

const LINE_HEIGHT: Record<number, number> = {
  12: 16 / 12,
  13: 18 / 13,
  14: 20 / 14,
  16: 26 / 16,
  18: 28 / 18,
  20: 30 / 20,
  22: 32 / 22,
  24: 34 / 24,
  28: 32 / 28,
  32: 36 / 32,
  40: 46 / 40,
  48: 52 / 48,
  64: 66 / 64,
  80: 80 / 80,
  96: 96 / 96,
  108: 108 / 108,
};

const TRACKING: Record<number, string> = {
  12: "0em",
  13: "0em",
  14: "0em",
  16: "0em",
  18: "0em",
  20: "0em",
  22: "0em",
  24: "0em",
  28: "-0.022em",
  32: "-0.022em",
  40: "-0.022em",
  48: "-0.022em",
  64: "-0.03em",
  80: "-0.03em",
  96: "-0.03em",
  108: "-0.03em",
};

export function mobileFontSize(desktop: number): number {
  if (desktop <= 24) return Math.max(16, desktop);
  return MOBILE_FONT_SIZE[desktop] ?? desktop;
}

export function lineHeightForSize(size: number): number {
  return LINE_HEIGHT[size] ?? 1.625;
}

export function trackingForSize(size: number): string {
  return TRACKING[size] ?? "0em";
}
