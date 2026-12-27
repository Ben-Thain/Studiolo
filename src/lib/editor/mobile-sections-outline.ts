import { orderedSectionsForPage } from "@/editor/section-order";
import type { EditorDoc, EditorSection } from "@/editor/types";

const MAX_LABEL = 48;

function truncate(value: string, max = MAX_LABEL): string {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

/** Things-style label: prefer section heading copy, then section name. */
export function sectionOutlineLabel(
  doc: EditorDoc,
  section: EditorSection,
): string {
  const elements = doc.elements
    .filter((element) => element.sectionId === section.id)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  for (const element of elements) {
    if (element.type !== "text") continue;
    const text = String(element.content.text ?? "").trim();
    if (!text) continue;
    const name = element.name.toLowerCase();
    const size = Number(element.content.fontSize ?? 0);
    const weight = Number(element.content.fontWeight ?? 400);
    if (
      name.includes("heading") ||
      name.includes("title") ||
      size >= 28 ||
      weight >= 500
    ) {
      return truncate(text);
    }
  }

  const named = section.name?.trim();
  if (named && named.toLowerCase() !== "section") return named;
  return "Section";
}

export function sectionNeighborSortOrder(
  doc: EditorDoc,
  pageId: string,
  sectionId: string,
  direction: -1 | 1,
): number | null {
  const sections = orderedSectionsForPage(doc, pageId);
  const index = sections.findIndex((item) => item.id === sectionId);
  const swap = sections[index + direction];
  return swap?.sortOrder ?? null;
}

export function nextSectionSortOrder(doc: EditorDoc, pageId: string): number {
  const sections = orderedSectionsForPage(doc, pageId);
  const last = sections[sections.length - 1];
  return (last?.sortOrder ?? 0) + 1;
}