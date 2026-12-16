import type { GridBox } from "@/editor/types";
import type { SiteSnapshot, SnapshotElement } from "@/lib/publish/types";

const ROW_GAP = 8;

type LayoutBox = GridBox & { hidden: boolean };

function layoutOf(
  el: SnapshotElement,
  layout: "desktop" | "mobile",
): LayoutBox | null {
  const box = el[layout];
  if (!box || box.hidden) return null;
  return box;
}

function rowSpan(box: LayoutBox): [number, number] {
  return [box.row, box.row + box.rows];
}

function bandsTouch(a: [number, number], b: [number, number]): boolean {
  return a[0] <= b[1] + ROW_GAP && b[0] <= a[1] + ROW_GAP;
}

function imageElements(home: SiteSnapshot["pages"][0]): SnapshotElement[] {
  return home.elements.filter((el) => el.type === "image");
}

export function groupBands(
  images: SnapshotElement[],
  layout: "desktop" | "mobile",
): SnapshotElement[][] {
  const visible = images
    .map((el) => ({ el, box: layoutOf(el, layout) }))
    .filter(
      (item): item is { el: SnapshotElement; box: LayoutBox } => !!item.box,
    )
    .sort((a, b) => a.box.row - b.box.row || a.box.col - b.box.col);

  const bands: SnapshotElement[][] = [];
  for (const { el, box } of visible) {
    const span = rowSpan(box);
    let placed = false;
    for (const band of bands) {
      const head = band[0]!;
      const first = layoutOf(head, layout);
      if (!first) continue;
      if (head.sectionId !== el.sectionId) continue;
      const bandRows = rowSpan(first);
      for (const member of band) {
        const mbox = layoutOf(member, layout);
        if (!mbox) continue;
        const ms = rowSpan(mbox);
        if (bandsTouch(span, ms)) {
          band.push(el);
          placed = true;
          break;
        }
      }
      if (placed) break;
      if (bandsTouch(span, bandRows)) {
        band.push(el);
        placed = true;
        break;
      }
    }
    if (!placed) bands.push([el]);
  }
  return bands;
}

function bandSpan(band: SnapshotElement[], layout: "desktop" | "mobile") {
  let start = Infinity;
  let end = -Infinity;
  let sectionId = "";
  let minCol = Infinity;
  let maxCol = -Infinity;
  for (const el of band) {
    const box = layoutOf(el, layout);
    if (!box) continue;
    sectionId = el.sectionId;
    const [rs, re] = rowSpan(box);
    start = Math.min(start, rs);
    end = Math.max(end, re);
    minCol = Math.min(minCol, box.col);
    maxCol = Math.max(maxCol, box.col + box.span);
  }
  return { start, end, sectionId, minCol, maxCol };
}

function captionForBand(
  home: SiteSnapshot["pages"][0],
  band: SnapshotElement[],
  layout: "desktop" | "mobile",
): string {
  const { end, sectionId, minCol, maxCol } = bandSpan(band, layout);
  const texts = home.elements
    .filter((el) => el.type === "text")
    .map((el) => ({ el, box: layoutOf(el, layout) }))
    .filter(
      (item): item is { el: SnapshotElement; box: LayoutBox } => !!item.box,
    )
    .filter(
      ({ el: textEl, box }) =>
        textEl.sectionId === sectionId &&
        box.row >= end &&
        box.row <= end + ROW_GAP &&
        box.col >= minCol &&
        box.col < maxCol,
    )
    .sort((a, b) => a.box.col - b.box.col || a.box.row - b.box.row);
  const text = texts[0]?.el.content;
  if (text && typeof text.text === "string" && text.text.trim()) {
    return text.text.trim();
  }
  return band[0]?.name ?? "Project";
}

export function listProjects(
  snapshot: SiteSnapshot,
): { id: string; label: string }[] {
  const home = snapshot.pages.find((p) => p.isHome);
  if (!home) return [];
  const images = imageElements(home);
  if (!images.length) return [];
  const layout: "desktop" | "mobile" = "desktop";
  const bands = groupBands(images, layout);
  return bands.map((band) => {
    const sorted = [...band].sort((a, b) => {
      const ab = layoutOf(a, layout);
      const bb = layoutOf(b, layout);
      if (!ab || !bb) return 0;
      return ab.col - bb.col || ab.row - bb.row;
    });
    const id = sorted[0]!.id;
    return { id, label: captionForBand(home, band, layout) };
  });
}
