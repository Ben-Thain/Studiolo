import type { EditorDoc, EditorElement } from "@/editor/types";

const MAX_LABEL = 20;

function truncate(value: string, max = MAX_LABEL): string {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

/** Human-friendly @mention label for an editor element (never a UUID). */
export function mentionLabelForElement(
  element: EditorElement,
  _doc: EditorDoc,
): string {
  const name = element.name?.trim();
  if (name) return truncate(name);

  if (element.type === "image") {
    const alt = String(element.content.alt ?? "").trim();
    if (alt) return truncate(alt);
    return "Image";
  }

  const text = String(element.content.text ?? "").trim();
  if (text) {
    const short = truncate(text, MAX_LABEL);
    const lower = element.name?.toLowerCase() ?? "";
    if (lower.includes("heading") || text.length < 40) {
      return short;
    }
    return truncate(`${short} text`);
  }

  return element.type === "text" ? "Text" : "Element";
}

export function mentionLabelById(
  doc: EditorDoc,
  elementId: string,
): string | null {
  const element = doc.elements.find((row) => row.id === elementId);
  if (!element) return null;
  return mentionLabelForElement(element, doc);
}