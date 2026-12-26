import { ROW_UNIT_PX } from "./grid";

/** Rough character capacity for a text box (prompt 17a). */
export function maxTextCharsForBox(
  span: number,
  fontSize: number,
  rows = 1,
): number {
  const cols = Math.max(1, span);
  const rowCount = Math.max(1, rows);
  const size = Math.min(40, Math.max(16, fontSize));
  const t = (size - 16) / (40 - 16);
  const charsPerCol = 9 + t * (4 - 9);
  return Math.max(1, Math.floor(cols * rowCount * charsPerCol));
}

/**
 * Grow a text box so its rows cover the measured height.
 * Never shrinks below the rows the user already set.
 */
export function autofitRows(
  currentRows: number,
  measuredHeightPx: number,
): number {
  const needed = Math.max(1, Math.ceil(measuredHeightPx / ROW_UNIT_PX));
  return Math.max(currentRows, needed);
}
