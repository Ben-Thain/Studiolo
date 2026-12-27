import type { AskControllerState } from "@/components/sites/ask/use-ask-controller";

export type MobileIslandPhase =
  | "resting"
  | "expanded"
  | "working"
  | "done"
  | "error";

export function resolveMobileIslandPhase(options: {
  uiExpanded: boolean;
  state: AskControllerState;
  lastDoneApplied: number;
  error: string | null;
}): MobileIslandPhase {
  const { uiExpanded, state, lastDoneApplied, error } = options;
  if (state === "sending" || state === "streaming") return "working";
  if (state === "done" && lastDoneApplied > 0 && !error) return "done";
  if (error && state === "error") return "error";
  if (uiExpanded) return "expanded";
  return "resting";
}

export function shouldShowMobileBlockActionBar(options: {
  hasSelection: boolean;
  phase: MobileIslandPhase;
}): boolean {
  if (!options.hasSelection) return false;
  return options.phase === "resting";
}