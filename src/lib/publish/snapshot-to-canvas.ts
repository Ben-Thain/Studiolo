import type { CanvasElement, CanvasSection } from "@/lib/sites/data";
import type { SiteSnapshot, SnapshotElement } from "@/lib/publish/types";

function toCanvasElement(element: SnapshotElement): CanvasElement {
  return {
    id: element.id,
    type: element.type,
    name: element.name,
    content: element.content,
    sortOrder: element.sortOrder,
    desktop: element.desktop,
    mobile: element.mobile,
  };
}

function sectionsFromParts(
  sections: SiteSnapshot["siteWide"]["sections"],
  elements: SnapshotElement[],
  siteWide: boolean,
): CanvasSection[] {
  return sections.map((section) => ({
    id: section.id,
    name: section.name,
    siteWide,
    elements: elements
      .filter((element) => element.sectionId === section.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(toCanvasElement),
  }));
}

/** Merge site-wide and page content for the public renderer. */
export function canvasSectionsForPage(
  snapshot: SiteSnapshot,
  pageId: string,
): CanvasSection[] {
  const page = snapshot.pages.find((item) => item.id === pageId);
  if (!page) return [];
  return [
    ...sectionsFromParts(
      snapshot.siteWide.sections,
      snapshot.siteWide.elements,
      true,
    ),
    ...sectionsFromParts(page.sections, page.elements, false),
  ];
}

export function navTitlesFromSnapshot(snapshot: SiteSnapshot): string[] {
  return snapshot.pages.filter((page) => page.inNav).map((page) => page.title);
}

export function navPagesFromSnapshot(
  snapshot: SiteSnapshot,
): { id: string; title: string }[] {
  return snapshot.pages
    .filter((page) => page.inNav)
    .map((page) => ({ id: page.id, title: page.title }));
}
