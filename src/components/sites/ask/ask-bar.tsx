"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
} from "react";
import type { AskView } from "@/lib/ask/types";
import { mentionLabelForElement } from "@/lib/ask/mention-label";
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
import { StudioAperture } from "../studio-aperture";

const AskAssetPicker = dynamic(
  () =>
    import("./ask-asset-picker").then((mod) => ({
      default: mod.AskAssetPicker,
    })),
  { ssr: false },
);

const LIGHT_SURFACE =
  "border border-black/[0.08] bg-white/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_1px_2px_rgba(0,0,0,0.05),0_8px_24px_-8px_rgba(0,0,0,0.10)] backdrop-blur-xl";

const ICON_BTN =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-white text-[#525252] transition-colors hover:border-black/[0.14] hover:text-[#0A0A0A]";

const DONE_ROW =
  "h-7 inline-flex items-center leading-none text-[13px] font-medium tracking-[-0.01em]";

const KINETIC_EASE = "ease-[cubic-bezier(0.2,0.9,0.2,1)]";

function gridReveal(open: boolean, reducedMotion: boolean) {
  return cn(
    "grid transition-[grid-template-rows,opacity] duration-200",
    KINETIC_EASE,
    open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
    reducedMotion && "!transition-none",
  );
}

export type AskBarProps = {
  variant?: "desktop" | "mobile";
  pageId: string;
  view: AskView;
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
  doneDismissMs?: number;
  doneDismissPaused?: boolean;
  doneDismissKey?: number;
  onComposerMentionHover?: (elementId: string | null) => void;
  /** Keep expanded resting dock while canvas selection is active (avoids compact thrash). */
  pinExpanded?: boolean;
  onShellModeChange?: (mode: string) => void;
};

function SuggestionIntentIcon({ suggestion }: { suggestion: string }) {
  const warm = suggestion.toLowerCase().includes("tone");
  const photo = suggestion.toLowerCase().includes("photo");
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="text-[#737373]">
      {photo ? (
        <>
          <rect x="1.5" y="2.5" width="9" height="7" rx="1" fill="none" stroke="currentColor" strokeWidth="1.25" />
          <path d="M2 7.5 4.5 5.5l1.5 1.5L8 4.5l2 2.5" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
        </>
      ) : warm ? (
        <path d="M6 2v8M3.5 4.5h5M3.5 7.5h5" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      ) : (
        <path d="M3 6h6M6 3v6" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      )}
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
  pageId,
  view,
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
  testingOverride: _testingOverride = false,
  comparing = false,
  canCompare = false,
  onCompareActive,
  onDismissDone,
  onUndoHoverChange,
  onDoneCapsuleInteraction,
  canUndo = true,
  doneDismissMs = 5500,
  doneDismissPaused = false,
  doneDismissKey = 0,
  onComposerMentionHover,
  pinExpanded = false,
  onShellModeChange,
}: AskBarProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [dockFocused, setDockFocused] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [mentionMenuOpen, setMentionMenuOpen] = useState(false);

  const busy = state === "sending" || state === "streaming";
  const showStop = state === "streaming" || state === "sending";
  const requestText = composerRequestText(segments);
  const suggestionsEligible =
    state === "idle" &&
    available &&
    isComposerEmpty(segments) &&
    askOptions.length === 0 &&
    attachments.length === 0;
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
  const showToolbarUsage = left !== null && left <= 5;

  const hasBlockingChrome =
    Boolean(error || partialMessage || attachmentError) ||
    shiftMentionHintActive ||
    showSelectionChip ||
    attachments.length > 0 ||
    state === "asking" ||
    Boolean(question);

  const dockExpanded =
    dockFocused ||
    attachMenuOpen ||
    mentionMenuOpen ||
    libraryOpen;

  const compactResting =
    !isMobile &&
    !pinExpanded &&
    state === "idle" &&
    !dockExpanded &&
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

  useEffect(() => {
    onShellModeChange?.(shellMode);
  }, [onShellModeChange, shellMode]);

  const showSuggestionShelf =
    suggestionsEligible &&
    shellMode === "expanded" &&
    (inputFocused || dockFocused);

  const morphTransition = cn(
    "transition-[width,border-radius,box-shadow,padding] duration-250",
    KINETIC_EASE,
    reducedMotion && "!transition-none",
  );
  const stateEnter = cn(
    !reducedMotion &&
      "animate-[ask-dock-state-in_160ms_ease-out_both]",
  );

  const composerPlaceholder =
    shellMode === "compact" ? ASK_COPY.placeholderCompact : placeholderFull;

  const shellSizeClass =
    shellMode === "compact"
      ? "flex h-11 w-[360px] max-w-full items-center rounded-full px-4"
      : shellMode === "working"
        ? "flex h-11 w-[320px] max-w-full items-center rounded-full px-4"
        : shellMode === "done"
          ? "flex h-11 w-fit max-w-[min(100%,580px)] items-center rounded-full px-4"
          : cn(
              "flex max-w-full flex-col rounded-[20px] p-2",
              isMobile ? "w-full" : "w-full max-w-[520px]",
            );

  const mentionMenuItems = useMemo(() => {
    const breakpoint = view;
    const onPage = new Set(
      doc.layouts
        .filter((row) => row.breakpoint === breakpoint)
        .map((row) => row.elementId),
    );
    return doc.elements
      .filter(
        (element) =>
          (element.pageId === null || element.pageId === pageId) &&
          onPage.has(element.id),
      )
      .map((element) => ({
        id: element.id,
        label: mentionLabelForElement(element, doc),
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [doc, pageId, view]);

  const handleDockBlurCapture = useCallback((event: FocusEvent<HTMLFormElement>) => {
    const next = event.relatedTarget as Node | null;
    if (!next || !event.currentTarget.contains(next)) {
      setDockFocused(false);
    }
  }, []);

  const composerField = (
    <AskComposerField
      ref={composerRef}
      segments={segments}
      onChange={onSegmentsChange}
      placeholder={composerPlaceholder}
      disabled={!available || disabled || busy}
      onSubmit={() => canSend && onSend()}
      highlightMentionHint={shiftMentionHintActive}
      theme="light"
      compactTypography={shellMode === "compact"}
      className="min-w-0 flex-1"
      onFocus={() => {
        setInputFocused(true);
        setDockFocused(true);
      }}
      onBlur={() => setInputFocused(false)}
      onComposerMentionHover={onComposerMentionHover}
      doc={doc}
    />
  );

  const sendButton = (
    <button
      type="submit"
      aria-label={ASK_COPY.send}
      aria-hidden={!canSend}
      tabIndex={canSend ? 0 : -1}
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] transition-[transform,opacity] duration-150 ease-out active:scale-[0.92]",
        canSend
          ? "scale-100 translate-y-0 opacity-100 hover:opacity-90"
          : "pointer-events-none scale-[0.8] translate-y-0.5 opacity-0",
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
        <form
          data-ask-dock
          aria-label={ASK_COPY.landmark}
          onSubmit={onSubmit}
          onPointerDownCapture={() => {
            if (state === "idle") setDockFocused(true);
          }}
          onFocusCapture={() => setDockFocused(true)}
          onBlurCapture={handleDockBlurCapture}
          className={cn(
            "relative w-full overflow-hidden font-[family-name:var(--font-inter)] text-[#0A0A0A]",
            LIGHT_SURFACE,
            morphTransition,
            shellSizeClass,
            isMobile &&
              "flex max-w-none w-full flex-col rounded-[20px] p-2",
          )}
        >
          {shellMode === "done" ? (
            <>
            <span
              key={doneDismissKey}
              aria-hidden
              className="pointer-events-none absolute bottom-0 left-4 right-4 z-10 h-[1.5px] origin-left bg-[#0A0A0A]/25"
              style={
                reducedMotion
                  ? { transform: "scaleX(0)" }
                  : {
                      animation: `studio-done-dismiss ${doneDismissMs}ms linear forwards`,
                      animationPlayState: doneDismissPaused ? "paused" : "running",
                    }
              }
            />
            <div
              className={cn(
                "flex h-full w-fit max-w-full items-center gap-2",
                stateEnter,
              )}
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
              <span
                className={cn(
                  DONE_ROW,
                  "whitespace-nowrap text-[#0A0A0A]",
                )}
              >
                {ASK_COPY.changedThings(lastDoneApplied)}
              </span>
              {canCompare && onCompareActive ? (
                <>
                  <span
                    className="h-3.5 w-px shrink-0 bg-black/10"
                    aria-hidden
                  />
                  <button
                    type="button"
                    className={cn(
                      DONE_ROW,
                      "rounded-md px-2 transition-colors hover:bg-black/[0.05] active:scale-[0.96]",
                      comparing && "bg-black/[0.05]",
                    )}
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
                </>
              ) : null}
              {onUndo && canUndo ? (
                <>
                  <span
                    className="h-3.5 w-px shrink-0 bg-black/10"
                    aria-hidden
                  />
                  <button
                    type="button"
                    className={cn(
                      DONE_ROW,
                      "rounded-md px-2 transition-colors hover:bg-black/[0.05] active:scale-[0.96]",
                    )}
                    onClick={onUndo}
                    onPointerEnter={() => onUndoHoverChange?.(true)}
                    onPointerLeave={() => onUndoHoverChange?.(false)}
                    onFocus={() => onUndoHoverChange?.(true)}
                    onBlur={() => onUndoHoverChange?.(false)}
                  >
                    {ASK_COPY.undo}
                  </button>
                </>
              ) : null}
              {onDismissDone ? (
                <>
                  <span
                    className="h-3.5 w-px shrink-0 bg-black/10"
                    aria-hidden
                  />
                  <button
                    type="button"
                    className="inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[#737373] hover:bg-black/[0.05] hover:text-[#0A0A0A] active:scale-[0.96]"
                    aria-label={ASK_COPY.close}
                    onClick={onDismissDone}
                  >
                    <Icon name="plus" size={14} className="rotate-45" />
                  </button>
                </>
              ) : null}
            </div>
            </>
          ) : shellMode === "working" ? (
            <div
              className={cn("flex w-full items-center gap-2.5", stateEnter)}
              role="status"
            >
              <StudioAperture working reducedMotion={reducedMotion} />
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium tracking-[-0.01em] text-[#0A0A0A]">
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
          ) : (
            <>
              <div
                className={gridReveal(showSuggestionShelf, reducedMotion)}
                aria-hidden={!showSuggestionShelf}
              >
                <div
                  className={cn(
                    "overflow-hidden",
                    !showSuggestionShelf && "pointer-events-none",
                  )}
                >
                  {showSuggestionShelf ? (
                    <div className="flex gap-1.5 overflow-x-auto border-b border-black/[0.06] pb-2">
                      {ASK_COPY.suggestions.map((suggestion, index) => (
                        <button
                          key={suggestion}
                          type="button"
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#FAFAF9] px-2.5 py-1 text-[12px] font-normal text-[#404040] transition-colors hover:border-black/[0.12] hover:text-[#0A0A0A] active:scale-[0.96]",
                            !reducedMotion && "studio-suggestion-enter",
                          )}
                          style={
                            reducedMotion
                              ? undefined
                              : { animationDelay: `${index * 40}ms` }
                          }
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() =>
                            onSegmentsChange(
                              applySuggestionText(segments, suggestion),
                            )
                          }
                        >
                          <SuggestionIntentIcon suggestion={suggestion} />
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="h-0" aria-hidden />
                  )}
                </div>
              </div>

              <div
                className={gridReveal(
                  Boolean(
                    (showSelectionChip || attachments.length > 0) &&
                      shellMode === "expanded",
                  ),
                  reducedMotion,
                )}
              >
                <div className="overflow-hidden">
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
                </div>
              </div>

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

              <div className="flex w-full min-w-0 flex-col">
                <div className="flex w-full min-w-0 items-center gap-3">
                  <StudioAperture
                    active={inputFocused || dockFocused}
                    reducedMotion={reducedMotion}
                  />
                  <div
                    className={cn(
                      "min-w-0 flex-1",
                      shellMode === "expanded" && "px-2.5 pt-1.5 pb-1",
                    )}
                  >
                    {composerField}
                  </div>
                  {shellMode === "compact" ? (
                    <span className="ml-auto shrink-0 text-[12px] text-black/[0.32] tabular-nums">
                      ⌘K
                    </span>
                  ) : null}
                </div>

                <div
                  className={gridReveal(
                    shellMode === "expanded",
                    reducedMotion,
                  )}
                >
                  <div className="overflow-hidden">
                    <div className="flex items-center justify-between gap-2 pt-0.5">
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
                          onOpenChange={setAttachMenuOpen}
                          trigger={
                            <button
                              type="button"
                              aria-label={ASK_COPY.addMenu}
                              disabled={
                                !canAddAttachments || !available || busy
                              }
                              onMouseDown={(event) => event.preventDefault()}
                              className={cn(
                                ICON_BTN,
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
                          <Menu
                            align="start"
                            onOpenChange={setMentionMenuOpen}
                            trigger={
                              <button
                                type="button"
                                aria-label="Insert an @mention from the page"
                                title="Shift and click an element to mention on canvas"
                                onMouseDown={(event) =>
                                  event.preventDefault()
                                }
                                className={cn(
                                  ICON_BTN,
                                  shiftMentionHintActive &&
                                    "border-black/[0.18] text-[#0A0A0A]",
                                )}
                              >
                                <span className="text-[13px] font-medium leading-none">
                                  @
                                </span>
                              </button>
                            }
                            items={
                              mentionMenuItems.length > 0
                                ? mentionMenuItems.map((row) => ({
                                    id: row.id,
                                    label: row.label,
                                    onSelect: () => {
                                      composerRef?.current?.insertMention(
                                        row.id,
                                        row.label,
                                      );
                                      composerRef?.current?.focus();
                                    },
                                  }))
                                : [
                                    {
                                      id: "empty",
                                      label: "No named elements on this page",
                                      disabled: true,
                                    },
                                  ]
                            }
                          />
                        ) : null}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {showToolbarUsage && state === "idle" ? (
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
                </div>
              </div>

              {error || partialMessage || attachmentError ? (
                <p className="text-[13px] text-[#F87171]" role="alert">
                  {error ?? partialMessage ?? attachmentError}
                </p>
              ) : null}
            </>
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
