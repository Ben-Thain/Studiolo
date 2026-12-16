import { groupBands } from "@/lib/client-links/projects";
import type { SiteSnapshot, SnapshotElement } from "@/lib/publish/types";

const ROW_GAP = 8;

type Layout = "desktop" | "mobile";

function layoutBox(el: SnapshotElement, layout: Layout) {
  const box = el[layout];
  if (!box || box.hidden) return null;
  return box;
}

function bandBlockIds(
  home: SiteSnapshot["pages"][0],
  band: SnapshotElement[],
  layout: Layout,
): Set<string> {
  const ids = new Set(band.map((el) => el.id));
  let end = 0;
  const sectionId = band[0]!.sectionId;
  let minCol = Infinity;
  let maxCol = -Infinity;
  for (const el of band) {
    const box = layoutBox(el, layout);
    if (!box) continue;
    end = Math.max(end, box.row + box.rows);
    minCol = Math.min(minCol, box.col);
    maxCol = Math.max(maxCol, box.col + box.span);
  }
  for (const el of home.elements) {
    if (el.type !== "text") continue;
    const box = layoutBox(el, layout);
    if (!box) continue;
    if (el.sectionId !== sectionId) continue;
    if (
      box.row >= end &&
      box.row <= end + ROW_GAP &&
      box.col >= minCol &&
      box.col < maxCol
    ) {
      ids.add(el.id);
    }
  }
  return ids;
}

function sectionTop(
  elements: SnapshotElement[],
  sectionId: string,
  layout: Layout,
) {
  return elements.reduce((min, el) => {
    if (el.sectionId !== sectionId) return min;
    const box = layoutBox(el, layout);
    if (!box) return min;
    return Math.min(min, box.row);
  }, Infinity);
}

function blockHeight(
  elements: SnapshotElement[],
  ids: Set<string>,
  layout: Layout,
) {
  let start = Infinity;
  let end = -Infinity;
  for (const el of elements) {
    if (!ids.has(el.id)) continue;
    const box = layoutBox(el, layout);
    if (!box) continue;
    start = Math.min(start, box.row);
    end = Math.max(end, box.row + box.rows);
  }
  if (!Number.isFinite(start)) return 0;
  return end - start;
}

function moveLayout(
  home: SiteSnapshot["pages"][0],
  elementId: string,
  layout: Layout,
): SnapshotElement[] {
  const images = home.elements.filter((el) => el.type === "image");
  const bands = groupBands(images, layout);
  const band = bands.find((b) => b.some((el) => el.id === elementId));
  if (!band) return home.elements;
  const blockIds = bandBlockIds(home, band, layout);
  const blockStart = band.reduce((min, el) => {
    const box = layoutBox(el, layout);
    if (!box) return min;
    return Math.min(min, box.row);
  }, Infinity);
  const sectionId = band[0]!.sectionId;
  const top = sectionTop(home.elements, sectionId, layout);
  if (blockStart <= top) return home.elements;
  const height = blockHeight(home.elements, blockIds, layout);
  const deltaDown = height + 1;
  const deltaUp = top - blockStart;

  return home.elements.map((el) => {
    const box = layoutBox(el, layout);
    if (!box) return el;
    if (blockIds.has(el.id)) {
      return { ...el, [layout]: { ...box, row: box.row + deltaUp } };
    }
    if (el.sectionId === sectionId && box.row < blockStart) {
      return { ...el, [layout]: { ...box, row: box.row + deltaDown } };
    }
    return el;
  });
}

export function applyPinnedProject(
  snapshot: SiteSnapshot,
  elementId: string | null | undefined,
): SiteSnapshot {
  if (!elementId) return snapshot;
  const homeIndex = snapshot.pages.findIndex((p) => p.isHome);
  if (homeIndex < 0) return snapshot;
  const home = snapshot.pages[homeIndex]!;
  if (!home.elements.some((el) => el.id === elementId)) return snapshot;

  let elements = home.elements;
  elements = moveLayout({ ...home, elements }, elementId, "desktop");
  elements = moveLayout({ ...home, elements }, elementId, "mobile");
  const pages = snapshot.pages.map((page, i) =>
    i === homeIndex ? { ...page, elements } : page,
  );
  return { ...snapshot, pages };
}
