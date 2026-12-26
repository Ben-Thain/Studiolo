import type { EditorDoc, EditorElement, EditorSection } from "@/editor/types";

const BLOCKED_TEXT = /<|https?:\/\/|javascript:|mailto:/i;

export function isHeaderSection(section: EditorSection): boolean {
  return section.pageId === null && section.name.trim() === "Header";
}

export function sectionHasForm(
  doc: EditorDoc,
  sectionId: string,
): boolean {
  return doc.elements.some(
    (element) => element.sectionId === sectionId && element.type === "form",
  );
}

export function isLockedSection(
  doc: EditorDoc,
  section: EditorSection,
): boolean {
  if (isHeaderSection(section)) return true;
  if (sectionHasForm(doc, section.id)) return true;
  return false;
}

export function isLockedElement(
  doc: EditorDoc,
  element: EditorElement,
): boolean {
  if (element.type === "nav" || element.type === "form") return true;
  const section = doc.sections.find((s) => s.id === element.sectionId);
  if (!section) return true;
  return isLockedSection(doc, section);
}

export function isLockedElementId(
  doc: EditorDoc,
  elementId: string,
): boolean {
  const element = doc.elements.find((e) => e.id === elementId);
  if (!element) return true;
  return isLockedElement(doc, element);
}

export function isLockedSectionId(
  doc: EditorDoc,
  sectionId: string,
): boolean {
  const section = doc.sections.find((s) => s.id === sectionId);
  if (!section) return true;
  return isLockedSection(doc, section);
}

export function textIsBlocked(text: string): boolean {
  return BLOCKED_TEXT.test(text);
}