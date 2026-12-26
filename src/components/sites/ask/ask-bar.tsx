"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import {
  useCallback,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Icon } from "@/components/ui/icons";
import { Menu } from "@/components/ui/menu";
import { ASK_COPY } from "@/lib/ask/copy";
import {
  applySuggestionText,
  composerRequestText,
  composerWithinLimit,
  isComposerEmpty,
  type ComposerSegment,
} from "@/lib/ask/composer";
import { cn } from "@/lib/utils";
import type { AskControllerState } from "./use-ask-controller";
import type { AskAttachmentItem } from "./use-ask-attachments";
import type { EditorDoc } from "@/editor/types";
import {
  AskComposerField,
  type AskComposerFieldHandle,
} from "./ask-composer-field";
import { AskDoneCheck } from "./ask-done-check";

const AskAssetPicker = dynamic(
  () =>
    import("./ask-asset-picker").then((mod) => ({
      default: mod.AskAssetPicker,
    })),
  { ssr: false },
);

const LIGHT_SURFACE =
  "bg-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_16px_40px_-10px_rgba(10,10,10,0.12),0_2px_6px_rgba(10,10,10,0.04)] ring-1 ring-black/[0.08] backdrop-blur-xl focus-within:ring-black/[0.15] focus-within:shadow-[inset_0_1px_0_rgba(255,255,255,0.95),0_20px_48px_-10px_rgba(10,10,10,0.16),0_4px_10px_rgba(10,10,10,0.05)]";

export type AskBarProps = {
  variant?: "desktop" | "mobile";
  doc: EditorDoc;
  segments: ComposerSegment[];
  onSegmentsChange: (segments: ComposerSegment[]) => void;
  composerRef?: React.RefObject<AskComposerFieldHandle | null>;
  state: AskControllerState;
  error: string | null;
  partialMessage: string | null;
  statusLine: string | null;
  question: string | null;
  askOptions: string[];
  onSelectOption: (option: string) => void;
  available: boolean;
  used: number | null;
  limit: number | null;
  lastDoneApplied: number;
  showSelectionChip: boolean;
  selectionLabel?: string;
  onClearSelection?: () => void;
  attachments: AskAttachmentItem[];
  attachmentError: string | null;
  onAddFiles: (files: FileList | File[]) => void;
  onRemoveAttachment: (index: number) => void;
  onPickLibraryAsset: (assetId: string, previewUrl: string) => void;
  canAddAttachments: boolean;
  isUploading: boolean;
  onSend: () => void;
  onStop: () => void;
  onUndo?: () => void;
  canUndo?: boolean;
  disabled?: boolean;
  shiftMentionHintActive?: boolean;
  reducedMotion?: boolean;
  testingOverride?: boolean;
  comparing?: boolean;
  canCompare?: boolean;
  onCompareActive?: (active: boolean) => void;
  onDismissDone?: () => void;
  onUndoHoverChange?: (hovering: boolean) => void;
  onDoneCapsuleInteraction?: (active: boolean) => void;
};

function StudioSparkle() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 14 14"
      aria-hidden
      className="size-4 shrink-0 text-[#525252] transition-colors group-hover:text-[#0A0A0A] group-focus-within:text-[#0A0A0A]"
    >
      <path
        d="M7 0.75 7.65 5.35 12.25 7 7.65 8.65 7 13.25 6.35 8.65 1.75 7 6.35 5.35Z"
        fill="currentColor"
      />
    </svg>
  );
}

function SendArrow({ active }: { active: boolean }) {
  const stroke = active ? "#FFFFFF" : "#A3A3A3";
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
      <path
        d="M7 11.5V2.5M7 2.5 4 5.5M7 2.5l3 3"
        fill="none"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AskBar({
  variant = "desktop",
  doc,
  segments,
  onSegmentsChange,
  composerRef,
  state,
  error,
  partialMessage,
  statusLine,
  question,
  askOptions,
  onSelectOption,
  available,
  used,
  limit,
  lastDoneApplied,
  showSelectionChip,
  selectionLabel,
  onClearSelection,
  attachments,
  attachmentError,
  onAddFiles,
  onRemoveAttachment,
  onPickLibraryAsset,
  canAddAttachments,
  isUploading,
  onSend,
  onStop,
  onUndo,
  disabled,
  shiftMentionHintActive,
  reducedMotion = false,
  testingOverride = false,
  comparing = false,
  canCompare = false,
  onCompareActive,
  onDismissDone,
  onUndoHoverChange,
  onDoneCapsuleInteraction,
}: AskBarProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);

  const busy =
    state === "sending" || state === "streaming" || state === "asking";
  const showStop = state === "streaming" || state === "sending";
  const requestText = composerRequestText(segments);
  const suggestionsEligible =
    state === "idle" &&
    available &&
    isComposerEmpty(segments) &&
    askOptions.length === 0 &&
    attachments.length === 0;
  const showSuggestionPills =
    suggestionsEligible && !inputFocused;

  const canSend =
    available &&
    !disabled &&
    !busy &&
    !isUploading &&
    requestText.length > 0 &&
    composerWithinLimit(segments) &&
    attachments.every(
      (row) => row.state === "ready" || row.state === "failed",
    ) &&
    attachments.every((row) => row.state !== "failed");

  const placeholderFull =
    !available
      ? ASK_COPY.placeholderUnavailable
      : state === "asking" || question
        ? ASK_COPY.placeholderAsking
        : ASK_COPY.placeholder;

  const left =
    used !== null && limit !== null ? Math.max(0, limit - used) : null;

  const onSubmit = useCallback(
    (event: FormEvent) => {
      event.preventDefault();
      if (!canSend) return;
      onSend();
    },
    [canSend, onSend],
  );

  const isMobile = variant === "mobile";
  const showDone =
    state === "done" && lastDoneApplied > 0 && !error;
  const showUsageCount =
    left !== null &&
    (inputFocused ||
      showDone ||
      busy ||
      testingOverride ||
      left <= 5);

  const hasBlockingChrome =
    Boolean(error || partialMessage || attachmentError) ||
    shiftMentionHintActive ||
    showSelectionChip ||
    attachments.length > 0 ||
    state === "asking" ||
    Boolean(question);

  const compactResting =
    !isMobile &&
    state === "idle" &&
    !inputFocused &&
    isComposerEmpty(segments) &&
    attachments.length === 0 &&
    !hasBlockingChrome;

  const shellMode = showDone
    ? "done"
    : state === "sending" || state === "streaming"
      ? "working"
      : compactResting
        ? "compact"
        : "expanded";

  const morphTransition =
    "transition-[max-width,border-radius,padding,box-shadow,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]";

  const composerPlaceholder =
    shellMode === "compact" ? ASK_COPY.placeholderCompact : placeholderFull;

  const shellSizeClass =
    shellMode === "compact"
      ? "max-w-[400px] min-h-[48px] rounded-full px-4 py-2"
      : shellMode === "working"
        ? "max-w-[320px] rounded-full px-3.5 py-2"
        : shellMode === "done"
          ? "max-w-[460px] rounded-full px-3.5 py-2"
          : "max-w-[580px] rounded-[20px] px-4 pb-2.5 pt-3.5";

  const composerField = (
    <AskComposerField
      ref={composerRef}
      segments={segments}
      onChange={onSegmentsChange}
      placeholder={composerPlaceholder}
      disabled={!available || disabled || (busy && shellMode === "working")}
      onSubmit={() => canSend && onSend()}
      highlightMentionHint={shiftMentionHintActive}
      theme="light"
      compactTypography={shellMode === "compact"}
      className={cn(shellMode === "compact" && "flex-1 min-w-0")}
      onFocus={() => setInputFocused(true)}
      onBlur={() => setInputFocused(false)}
    />
  );

  const sendButton = (
    <button
      type="submit"
      aria-label={ASK_COPY.send}
      disabled={!canSend}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full transition-colors duration-200",
        "size-8",
        canSend ? "bg-[#0A0A0A] hover:opacity-90" : "bg-[#F3F3F1]",
        isMobile && "min-h-11 min-w-11",
      )}
    >
      <SendArrow active={canSend} />
    </button>
  );

  return (
    <>
      <div
        className={cn(
          "flex w-full flex-col items-center",
          isMobile ? "max-w-none" : "max-w-[580px]",
        )}
      >
        <div
          className={cn(
            "mb-3 flex w-full justify-center gap-2 px-1 transition-all duration-200",
            isMobile ? "max-w-none flex-wrap" : "max-w-[580px] flex-nowrap",
            showSuggestionPills
              ? cn("opacity-100", isMobile ? "max-h-28" : "max-h-12")
              : "pointer-events-none max-h-0 overflow-hidden opacity-0",
          )}
        >
          {ASK_COPY.suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="shrink-0 rounded-full border border-black/[0.08] bg-white/92 px-3 py-1.5 text-[12.5px] font-normal text-[#404040] shadow-[0_2px_8px_rgba(0,0,0,0.05)] transition-all hover:border-black/[0.16] hover:text-[#0A0A0A]"
              onClick={() =>
                onSegmentsChange(applySuggestionText(segments, suggestion))
              }
            >
              {suggestion}
            </button>
          ))}
        </div>

        <form
          aria-label={ASK_COPY.landmark}
          onSubmit={onSubmit}
          className={cn(
            "w-full font-[family-name:var(--font-inter)] text-[#0A0A0A]",
            LIGHT_SURFACE,
            morphTransition,
            shellSizeClass,
            isMobile && "max-w-none rounded-[20px] px-4 pb-2.5 pt-3.5",
          )}
        >
          {shellMode === "done" ? (
            <div
              className="flex w-full flex-wrap items-center gap-2"
              role="status"
              onPointerEnter={() => onDoneCapsuleInteraction?.(true)}
              onPointerLeave={() => onDoneCapsuleInteraction?.(false)}
              onFocusCapture={() => onDoneCapsuleInteraction?.(true)}
              onBlurCapture={(event) => {
                const next = event.relatedTarget as Node | null;
                if (!next || !event.currentTarget.contains(next)) {
                  onDoneCapsuleInteraction?.(false);
                }
              }}
            >
              <AskDoneCheck reducedMotion={reducedMotion} />
              <span className="text-[15px] font-medium leading-[22px] text-[#0A0A0A]">
                {ASK_COPY.changedThings(lastDoneApplied)}
              </span>
              {comparing ? (
                <span className="rounded-full bg-[#0A0A0A] px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-white">
                  {ASK_COPY.original}
                </span>
              ) : null}
              {canCompare && onCompareActive ? (
                <button
                  type="button"
                  className="rounded-full bg-black/[0.05] px-2.5 py-1 text-[12.5px] font-medium text-[#0A0A0A] transition-colors hover:bg-black/[0.10]"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    onCompareActive(true);
                  }}
                  onPointerUp={() => onCompareActive(false)}
                  onPointerLeave={() => onCompareActive(false)}
                  onPointerCancel={() => onCompareActive(false)}
                >
                  {ASK_COPY.compare}
                </button>
              ) : null}
              {onUndo ? (
                <button
                  type="button"
                  className="rounded-full bg-black/[0.05] px-2.5 py-1 text-[12.5px] font-medium text-[#0A0A0A] transition-colors hover:bg-black/[0.10]"
                  onClick={onUndo}
                  onPointerEnter={() => onUndoHoverChange?.(true)}
                  onPointerLeave={() => onUndoHoverChange?.(false)}
                  onFocus={() => onUndoHoverChange?.(true)}
                  onBlur={() => onUndoHoverChange?.(false)}
                >
                  {ASK_COPY.undo}
                </button>
              ) : null}
              {left !== null ? (
                <span className="text-[12px] tabular-nums text-[#737373]">
                  {ASK_COPY.usageLeft(left)}
                </span>
              ) : null}
              {onDismissDone ? (
                <button
                  type="button"
                  className="ml-auto inline-flex size-8 items-center justify-center rounded-full text-[#737373] hover:bg-black/[0.05] hover:text-[#0A0A0A]"
                  aria-label={ASK_COPY.close}
                  onClick={onDismissDone}
                >
                  <Icon name="plus" size={14} className="rotate-45" />
                </button>
              ) : null}
            </div>
          ) : shellMode === "working" ? (
            <div className="flex items-center gap-2.5" role="status">
              <span
                className={cn(
                  "size-2 shrink-0 rounded-full bg-[#0A0A0A]",
                  !reducedMotion && "animate-pulse",
                )}
                aria-hidden
              />
              <span className="min-w-0 flex-1 truncate text-[13px] text-[#0A0A0A]">
                {statusLine ?? ASK_COPY.statusUpdating}
              </span>
              {showStop ? (
                <button
                  type="button"
                  className={cn(
                    "shrink-0 rounded-full bg-black/[0.06] px-3 py-1.5 text-[13px] font-medium text-[#0A0A0A] transition-colors hover:bg-black/[0.11]",
                    isMobile && "min-h-11",
                  )}
                  onClick={onStop}
                >
                  {ASK_COPY.stop}
                </button>
              ) : null}
            </div>
          ) : shellMode === "compact" ? (
            <div className="group flex items-center gap-3">
              <StudioSparkle />
              {composerField}
              {sendButton}
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {(showSelectionChip || attachments.length > 0) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {showSelectionChip ? (
                    <span className="inline-flex h-8 max-w-full items-center gap-1 rounded-md bg-[#F3F3F1] px-2 text-[13px] text-[#0A0A0A] ring-1 ring-black/[0.08]">
                      <span className="truncate">
                        {selectionLabel ?? ASK_COPY.selectionChip}
                      </span>
                      {onClearSelection ? (
                        <button
                          type="button"
                          className="inline-flex size-6 items-center justify-center rounded-md text-[#737373]"
                          aria-label="Clear selection"
                          onClick={onClearSelection}
                        >
                          <Icon name="plus" size={12} className="rotate-45" />
                        </button>
                      ) : null}
                    </span>
                  ) : null}
                  {attachments.map((item, index) => (
                    <span
                      key={item.ref}
                      className="relative size-11 shrink-0 overflow-hidden rounded-md border border-black/[0.08] bg-[#F3F3F1]"
                    >
                      {item.previewUrl ? (
                        <Image
                          src={item.previewUrl}
                          alt=""
                          fill
                          unoptimized
                          className="object-cover"
                          sizes="44px"
                        />
                      ) : null}
                      <button
                        type="button"
                        aria-label={`${ASK_COPY.removePhoto} ${index + 1}`}
                        className="absolute -right-1 -top-1 inline-flex size-5 items-center justify-center rounded-full border border-black/[0.08] bg-white text-[#737373]"
                        onClick={() => onRemoveAttachment(index)}
                      >
                        <Icon name="plus" size={10} className="rotate-45" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {question && state === "asking" ? (
                <p className="text-[14px] leading-5 text-[#0A0A0A]">
                  <span className="text-[#737373]">{ASK_COPY.askFollowUp}: </span>
                  {question}
                </p>
              ) : null}

              {askOptions.length > 0 && state === "asking" ? (
                <div className="flex flex-wrap gap-2">
                  {askOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className="min-h-11 rounded-full border border-black/[0.08] bg-[#F3F3F1] px-3 py-1.5 text-[13px] text-[#0A0A0A] hover:bg-black/[0.04]"
                      onClick={() => onSelectOption(opt)}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : null}

              {composerField}

              {error || partialMessage || attachmentError ? (
                <p className="text-[13px] text-[#F87171]" role="alert">
                  {error ?? partialMessage ?? attachmentError}
                </p>
              ) : null}

              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    multiple
                    onChange={(event) => {
                      const files = event.target.files;
                      if (files?.length) onAddFiles(files);
                      event.target.value = "";
                    }}
                  />
                  <Menu
                    align="start"
                    trigger={
                      <button
                        type="button"
                        aria-label={ASK_COPY.addMenu}
                        disabled={!canAddAttachments || !available || busy}
                        className={cn(
                          "inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-black/[0.10] bg-white text-[#525252] transition-colors hover:border-black/[0.20] hover:text-[#0A0A0A]",
                          isMobile && "min-h-11 min-w-11",
                        )}
                      >
                        <Icon name="plus" size={16} />
                      </button>
                    }
                    items={[
                      {
                        id: "photos",
                        label: ASK_COPY.attachPhotos,
                        icon: <Icon name="image" size={16} />,
                        onSelect: () => fileRef.current?.click(),
                        disabled: !canAddAttachments,
                      },
                      {
                        id: "library",
                        label: ASK_COPY.attachLibrary,
                        icon: <Icon name="layers" size={16} />,
                        onSelect: () => setLibraryOpen(true),
                        disabled: !canAddAttachments,
                      },
                    ]}
                  />
                  {!isMobile ? (
                    <span
                      className={cn(
                        "hidden items-center gap-1 text-[12px] text-[#737373] transition-colors md:inline-flex",
                        shiftMentionHintActive && "text-[#0A0A0A]",
                      )}
                    >
                      <kbd className="rounded border border-black/[0.08] bg-black/[0.04] px-1 text-[11px] text-[#525252]">
                        ⇧
                      </kbd>
                      <span>+ click to mention</span>
                    </span>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {showUsageCount && state === "idle" ? (
                    <span className="text-[12px] tabular-nums text-[#737373]">
                      {ASK_COPY.usageLeft(left!)}
                    </span>
                  ) : null}
                  {showStop ? (
                    <button
                      type="button"
                      className="min-h-11 rounded-full bg-black/[0.06] px-4 text-[14px] text-[#0A0A0A] hover:bg-black/[0.11]"
                      onClick={onStop}
                    >
                      {ASK_COPY.stop}
                    </button>
                  ) : (
                    sendButton
                  )}
                </div>
              </div>
            </div>
          )}

        </form>
      </div>

      <AskAssetPicker
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        doc={doc}
        onPick={onPickLibraryAsset}
      />
    </>
  );
}
