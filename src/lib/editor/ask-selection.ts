/**
 * Ask Studiolo selection scope: couples canvas block selection with the optional
 * "context chip" without fighting when the user clicks another block while Ask is open.
 */

export function resolveAskScopeId(
  selectedId: string | null,
  chipDismissedFor: string | null,
): string | null {
  if (!selectedId) return null;
  if (chipDismissedFor === selectedId) return null;
  return selectedId;
}

export function shouldClearChipDismissal(
  selectedId: string | null,
  chipDismissedFor: string | null,
): boolean {
  return (
    selectedId !== null &&
    chipDismissedFor !== null &&
    chipDismissedFor !== selectedId
  );
}

/** Ask reticle tracks explicit scope only — not every canvas selection while idle. */
export function askReticleElementId(
  askScopeId: string | null,
  options: {
    shiftMentionMode: boolean;
    askBusy: boolean;
    highlightActive: boolean;
  },
): string | null {
  if (options.shiftMentionMode || options.askBusy || options.highlightActive) {
    return askScopeId;
  }
  return null;
}

export function shouldKeepAskDockExpanded(options: {
  selectedId: string | null;
  shiftMentionHintActive: boolean;
  showSelectionChip: boolean;
}): boolean {
  return Boolean(
    options.selectedId ||
      options.shiftMentionHintActive ||
      options.showSelectionChip,
  );
}

export function shouldFocusCanvasItemOnPointerDown(activeElement: Element | null): boolean {
  if (!activeElement) return true;
  if (activeElement.closest("[data-ask-dock]")) return false;
  if (activeElement.closest("[contenteditable='true']")) return false;
  return true;
}

/** Prevent default pointerdown so focus stays in Ask when selecting a block. */
export function shouldPreventCanvasFocusSteal(
  activeElement: Element | null,
  eventTarget: EventTarget | null,
): boolean {
  if (shouldFocusCanvasItemOnPointerDown(activeElement)) return false;
  const el = eventTarget instanceof HTMLElement ? eventTarget : null;
  if (el?.closest("textarea, input, button, [contenteditable='true']")) {
    return false;
  }
  return true;
}