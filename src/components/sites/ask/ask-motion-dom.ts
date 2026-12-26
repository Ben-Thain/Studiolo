import type { AskAction } from "@/lib/ask/schema";
import type { EditorCommand } from "@/editor/command-types";
import type { AskHandTarget } from "./ask-hand";

export function measureElementTarget(elementId: string): AskHandTarget {
  if (typeof document === "undefined") return null;
  const node = document.querySelector(`[data-element-id="${elementId}"]`);
  if (!node) return null;
  const rect = node.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return null;
  return {
    left: rect.left,
    top: rect.top,
    width: rect.width,
    height: rect.height,
  };
}

export function primaryElementId(
  commands: EditorCommand[],
  action: AskAction,
): string | null {
  for (const command of commands) {
    if ("elementId" in command && typeof command.elementId === "string") {
      return command.elementId;
    }
  }
  if ("id" in action && typeof action.id === "string") return action.id;
  return null;
}

export type KineticKind = "text" | "image" | "other";

export function kineticKindForAction(action: AskAction): KineticKind {
  if (action.a === "setText" || action.a === "addText") return "text";
  if (action.a === "setImage" || action.a === "addImage") return "image";
  return "other";
}

const KINETIC_CLASS: Record<KineticKind, string> = {
  text: "ask-kinetic-text",
  image: "ask-kinetic-image",
  other: "ask-kinetic-other",
};

export function runKineticMaterialisation(
  elementId: string,
  kind: KineticKind,
  reducedMotion: boolean,
): void {
  if (reducedMotion || typeof document === "undefined") return;
  const node = document.querySelector(`[data-element-id="${elementId}"]`);
  if (!node) return;
  const cls = KINETIC_CLASS[kind];
  node.classList.remove(...Object.values(KINETIC_CLASS));
  node.classList.add(cls);
  window.setTimeout(() => {
    node.classList.remove(cls);
  }, 420);
}