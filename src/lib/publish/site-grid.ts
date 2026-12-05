/** Published layout grid (96 columns, 8px rows). No editor imports. */

export const ROW_UNIT_PX = 8;
export const GRID_TEMPLATE = "repeat(96, minmax(0, 1fr))";

export type PublishGridBox = {
  col: number;
  span: number;
  row: number;
  rows: number;
  z?: number;
};

export function gridPlacement(box: PublishGridBox): {
  gridColumn: string;
  gridRow: string;
  zIndex: number;
} {
  return {
    gridColumn: `${box.col} / span ${box.span}`,
    gridRow: `${box.row} / span ${box.rows}`,
    zIndex: (box.z ?? 0) + 1,
  };
}
