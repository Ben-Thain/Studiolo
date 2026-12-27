import type { EditorElement } from "@/editor/types";

/** Human label for canvas hover chrome (11px micro-pill). */
export function canvasBlockLabel(element: EditorElement): string {
  if (element.type === "image") return "Photo";
  if (element.type === "form") return "Form";
  if (element.type === "nav") return "Navigation";
  const size = Number(
    (element.content as { fontSize?: number }).fontSize ?? 18,
  );
  if (size >= 32) return "Heading";
  const name = element.name.toLowerCase();
  if (name.includes("button") || name.includes("cta")) return "Button";
  return "Text";
}

export function nudgeGridStep(shiftKey: boolean): number {
  return shiftKey ? 3 : 1;
}

export function isEditorTextInputTarget(target: EventTarget | null): boolean {
  const el =
    target instanceof HTMLElement
      ? target
      : target instanceof Element
        ? target
        : null;
  if (!el) return false;
  if (el.closest("[data-ask-dock]")) return true;
  if (el.closest("[contenteditable='true']")) return true;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA";
}

export function shouldHandleCanvasKeyboard(
  activeElement: Element | null,
): boolean {
  if (!activeElement) return true;
  if (activeElement.closest("[data-ask-dock]")) return false;
  if (activeElement.closest("[contenteditable='true']")) return false;
  const tag = activeElement.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA") return false;
  return true;
}

export type EscDismissTarget = "editing" | "selection" | "none";

/** Esc steps out: inline edit → selection → deselect. */
export function escDismissTarget(options: {
  editingId: string | null;
  selectedId: string | null;
}): EscDismissTarget {
  if (options.editingId) return "editing";
  if (options.selectedId) return "selection";
  return "none";
}

export function actionPillPlacement(options: {
  blockTopPx: number;
  pillHeightPx?: number;
  flipBelowTopPx?: number;
}): "above" | "below" {
  const pill = options.pillHeightPx ?? 32;
  const threshold = options.flipBelowTopPx ?? 40;
  return options.blockTopPx < threshold + pill ? "below" : "above";
}

export function isImageDragEvent(event: {
  dataTransfer: DataTransfer | null;
}): boolean {
  const types = event.dataTransfer?.types ?? [];
  if (types.includes("Files")) return true;
  return Array.from(types).some((type) => type === "application/x-moz-file");
}

export function imageFileFromDataTransfer(
  dataTransfer: DataTransfer | null,
): File | null {
  if (!dataTransfer) return null;
  const file = Array.from(dataTransfer.files).find((item) =>
    item.type.startsWith("image/"),
  );
  return file ?? null;
}