import { legacy12To96 } from "./grid";
import type { ElementLayout } from "./types";

/** 12-column placements (seed + old drafts) stored as if the grid were still 12 wide. */
export function isLegacy12GridPlacement(layout: ElementLayout): boolean {
  if (layout.col > 12 || layout.span > 12) return false;
  return layout.col + layout.span <= 13;
}

export function normalizeLegacyGridLayout(layout: ElementLayout): ElementLayout {
  if (!isLegacy12GridPlacement(layout)) return layout;
  const converted = legacy12To96({ col: layout.col, span: layout.span });
  return { ...layout, col: converted.col, span: converted.span };
}