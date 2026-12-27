import type { EditorDoc, EditorElement } from "@/editor/types";

export function mobileBlockEditTitle(element: EditorElement): string {
  switch (element.type) {
    case "image":
      return "Photo";
    case "form":
      return "Form";
    case "nav":
      return "Navigation";
    case "text": {
      const name = element.name.toLowerCase();
      if (name.includes("heading") || name.includes("title")) return "Heading";
      if (name.includes("button")) return "Button";
      return "Text";
    }
    default:
      return "Block";
  }
}

export function mobileBlockLinkValue(element: EditorElement): string {
  if (!element.content.link) return "";
  return String((element.content.link as { value?: string }).value ?? "");
}

export function parseMobileBlockLink(trimmed: string): {
  kind: "page" | "url" | "email";
  value: string;
} | null {
  if (!trimmed) return null;
  const kind = trimmed.includes("@")
    ? "email"
    : trimmed.startsWith("http")
      ? "url"
      : "page";
  return { kind, value: trimmed };
}

export function mobileEditSheetShouldOpen(
  layout: "desktop" | "mobile",
  pointerType: string,
): boolean {
  return layout === "mobile" && pointerType === "touch";
}

export function imageThumbUrl(
  doc: EditorDoc,
  element: EditorElement,
): string | undefined {
  if (element.type !== "image" || !element.content.assetId) return undefined;
  return doc.assets?.[String(element.content.assetId)]?.readUrl;
}