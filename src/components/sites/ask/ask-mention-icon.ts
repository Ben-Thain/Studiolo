import type { EditorDoc } from "@/editor/types";

export type MentionIconKind = "text" | "image" | "section";

export function mentionIconKind(
  doc: EditorDoc,
  elementId: string,
): MentionIconKind {
  const element = doc.elements.find((item) => item.id === elementId);
  if (!element) return "section";
  if (element.type === "text") return "text";
  if (element.type === "image") return "image";
  return "section";
}

export function mentionIconMarkup(kind: MentionIconKind): string {
  if (kind === "text") {
    return `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" class="shrink-0 text-[#737373]"><path d="M3.5 3h5M3.5 6h5M3.5 9h3" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>`;
  }
  if (kind === "image") {
    return `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" class="shrink-0 text-[#737373]"><rect x="1.5" y="2.5" width="9" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.25"/><path d="M2 7.5 4.5 5.5l1.5 1.5L8 4.5l2 2.5" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>`;
  }
  return `<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" class="shrink-0 text-[#737373]"><rect x="2" y="2.5" width="8" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.25"/><path d="M2 5.5h8" fill="none" stroke="currentColor" stroke-width="1.25"/></svg>`;
}