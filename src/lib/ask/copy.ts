/** British English copy for Ask Studiolo (prompt 17a/17b). */

import { ASK_DAILY_LIMIT, ASK_MAX_PHOTOS } from "./constants";

/** Tailwind class bundles — Inter typography, no CSS-in-JS. */
export const ASK_CLASSES = {
  bar:
    "rounded-pop border border-line bg-bg shadow-pop text-ink font-[family-name:var(--font-inter)]",
  barInner: "flex flex-col gap-2 px-3 py-2",
  input:
    "min-h-11 w-full resize-none bg-transparent text-[15px] leading-[22px] text-ink placeholder:text-ink-3 outline-none",
  chip:
    "inline-flex h-8 max-w-full items-center gap-1 rounded-control border border-line bg-fill-hover px-2 text-[13px] leading-4 text-ink-2",
  chipDismiss:
    "inline-flex size-8 shrink-0 items-center justify-center rounded-control text-ink-3 hover:bg-fill-selected",
  suggestion:
    "inline-flex h-8 items-center rounded-control border border-line px-2.5 text-[13px] leading-4 text-ink-2 hover:bg-fill-hover",
  status: "text-[13px] leading-4 text-ink-3",
  statusError: "text-[13px] leading-4 text-error",
  thumb:
    "relative size-11 shrink-0 overflow-hidden rounded-control border border-line bg-surface-2",
  monoDialog:
    "font-mono text-[13px] leading-5 tabular-nums text-ink-2",
  touchTarget: "inline-flex min-h-11 min-w-11 items-center justify-center",
} as const;

export const ASK_COPY = {
  landmark: "Ask Studiolo",
  placeholder: "Ask Studiolo to change anything…",
  placeholderCompact: "Ask Studiolo…",
  mentionHint: "Shift + click to mention",
  mentionHintKbd: "⇧ + click to mention",
  statusUpdating: "Updating your page…",
  usageLeft: (left: number) => `${left} left`,
  changedThings: (n: number) =>
    n === 1 ? "Changed 1 thing" : `Changed ${n} things`,
  placeholderSelection: "Describe a change to this…",
  placeholderAsking: "Choose an option or answer in your own words…",
  placeholderUnavailable: "Ask Studiolo isn’t available yet.",
  send: "Send",
  stop: "Stop",
  undo: "Undo",
  compare: "Compare",
  original: "Original",
  close: "Close",
  addMenu: "Add",
  attachPhotos: "Attach photos",
  attachLibrary: "Choose from library",
  selectionChip: "This selection",
  suggestions: [
    "Shorten the intro",
    "Make the tone warmer",
    "Swap the hero photos",
  ] as const,
  statusSaving: "Saving your page…",
  statusSending: "Sending…",
  statusThinking: "Thinking…",
  statusApplying: "Applying changes…",
  statusApplyingN: (n: number) =>
    n === 1 ? "Applying change 1…" : `Applying change ${n}…`,
  done: (applied: number) =>
    applied === 1
      ? "Done — 1 change applied."
      : `Done — ${applied} changes applied.`,
  doneNoChange: "Done — no changes needed.",
  stopped: "Stopped.",
  partialConnection:
    "Connection dropped before Ask finished. Your page may be partly updated.",
  usageToday: (used: number, limit: number) =>
    `${used} of ${limit} edits used today`,
  unavailable: "Ask Studiolo isn't available right now.",
  limit: "You’ve used your edits for today.",
  burst: "Too many asks in a row. Try again in a minute.",
  provider: "Ask Studiolo couldn’t reply. Try again.",
  photoTooLarge: "That photo is too large.",
  tooManyPhotos: `You can attach up to ${ASK_MAX_PHOTOS} photos.`,
  badRequest: "That ask couldn’t be sent.",
  auth: "Sign in to use Ask Studiolo.",
  limitDialogTitle: "Daily edit limit reached",
  limitDialogBody: `You've used all ${ASK_DAILY_LIMIT} Ask Studiolo edits for today. Your count resets tomorrow.`,
  limitDialogTestingCaption: "Testing only — remove before public launch",
  limitDialogContinueTesting: "Continue anyway (testing)",
  attachTooLarge: "That photo is too large.",
  attachWrongType: "That file isn’t a photo.",
  attachUploadFailed: "Couldn’t upload that photo.",
  attachTooMany: `You can attach up to ${ASK_MAX_PHOTOS} photos.`,
  placedPhotos: (n: number) =>
    n === 1 ? "Placed 1 photo." : `Placed ${n} photos.`,
  uploading: (pct: number) => `Uploading… ${pct}%`,
  retryUpload: "Try again",
  removePhoto: "Remove photo",
  libraryTitle: "Choose a photo",
  libraryEmpty: "No photos in this site yet.",
  askFollowUp: "Ask needs your answer",
} as const;

export type AskAttachmentErrorCode =
  | "too_large"
  | "wrong_type"
  | "upload_failed"
  | "too_many";

export function askAttachmentErrorMessage(
  code: AskAttachmentErrorCode,
): string {
  switch (code) {
    case "too_large":
      return ASK_COPY.attachTooLarge;
    case "wrong_type":
      return ASK_COPY.attachWrongType;
    case "upload_failed":
      return ASK_COPY.attachUploadFailed;
    case "too_many":
      return ASK_COPY.attachTooMany;
    default:
      return ASK_COPY.badRequest;
  }
}

export function askServerErrorMessage(
  code:
    | "auth"
    | "unavailable"
    | "limit"
    | "burst"
    | "badRequest"
    | "provider"
    | "photoTooLarge"
    | "tooManyPhotos",
): string {
  switch (code) {
    case "auth":
      return ASK_COPY.auth;
    case "limit":
      return ASK_COPY.limit;
    case "burst":
      return ASK_COPY.burst;
    case "unavailable":
      return ASK_COPY.unavailable;
    case "provider":
      return ASK_COPY.provider;
    case "photoTooLarge":
      return ASK_COPY.photoTooLarge;
    case "tooManyPhotos":
      return ASK_COPY.tooManyPhotos;
    default:
      return ASK_COPY.badRequest;
  }
}