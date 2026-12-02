import type { EditorDoc, EditorSection } from "./types";

/** Site-wide sections first, then page sections by sort order; ties broken by id. */
export function orderedSectionsForPage(
  doc: EditorDoc,
  pageId: string,
): EditorSection[] {
  return doc.sections
    .filter((section) => section.pageId === null || section.pageId === pageId)
    .sort((a, b) => {
      const aWide = a.pageId === null ? 0 : 1;
      const bWide = b.pageId === null ? 0 : 1;
      if (aWide !== bWide) return aWide - bWide;
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.id.localeCompare(b.id);
    });
}
