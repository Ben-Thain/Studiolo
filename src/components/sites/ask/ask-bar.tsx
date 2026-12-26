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
};

function SendArrow({ active }: { active: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
      <path
        d="M7 11.5V2.5M7 2.5 4 5.5M7 2.5l3 3"
        fill="none"
        stroke={active ? "#FFFFFF" : "#A3A3A3"}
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

  const placeholder =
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

  return (
    <>
      <div className="flex w-full max-w-[580px] flex-col items-center">
        <div
          className={cn(
            "mb-3 flex w-full max-w-[580px] justify-center gap-2 px-1 transition-all duration-200",
            isMobile ? "flex-wrap" : "flex-nowrap",
            showSuggestionPills
              ? cn(
                  "opacity-100",
                  isMobile ? "max-h-28" : "max-h-12",
                )
              : "pointer-events-none max-h-0 overflow-hidden opacity-0",
          )}
        >
            {ASK_COPY.suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                className="shrink-0 rounded-full border border-black/[0.07] bg-white/90 px-3 py-1.5 text-[12.5px] font-normal text-[#525252] shadow-[0_2px_8px_rgba(10,10,10,0.04)] backdrop-blur-md transition-all hover:border-black/[0.14] hover:bg-white hover:text-[#0A0A0A]"
                onClick={() =>
                  onSegmentsChange(
                    applySuggestionText(segments, suggestion),
                  )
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
            "w-full rounded-[16px] bg-white/90 font-[family-name:var(--font-inter)] shadow-[0_16px_40px_-8px_rgba(10,10,10,0.12),0_2px_6px_rgba(10,10,10,0.04)] ring-1 ring-black/[0.08] backdrop-blur-xl transition-[box-shadow,ring-color] duration-200 focus-within:shadow-[0_20px_48px_-8px_rgba(10,10,10,0.15),0_4px_10px_rgba(10,10,10,0.05)] focus-within:ring-black/[0.16]",
            isMobile && "max-w-none",
          )}
        >
          {(busy || showDone) && !reducedMotion ? (
            <div
              className="h-0.5 w-full overflow-hidden rounded-t-2xl bg-[#F5F5F5]"
              aria-hidden
            >
              {busy ? (
                <div className="h-full w-1/3 animate-[ask-shimmer_1.2s_ease-in-out_infinite] bg-[#0A0A0A]/20" />
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-col gap-2.5 px-4 pb-2.5 pt-3.5">
            {(showSelectionChip || attachments.length > 0) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {showSelectionChip ? (
                  <span className="inline-flex h-8 max-w-full items-center gap-1 rounded-md border border-[#E5E5E5] bg-[#F5F5F5] px-2 text-[13px] text-[#525252]">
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
                    className="relative size-11 shrink-0 overflow-hidden rounded-md border border-[#E5E5E5] bg-[#F5F5F5]"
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
                      className="absolute -right-1 -top-1 inline-flex size-5 items-center justify-center rounded-full border border-[#E5E5E5] bg-white text-[#737373]"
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
                    className="min-h-11 rounded-full border border-[#E5E5E5] px-3 py-1.5 text-[13px] text-[#525252] hover:border-[#D4D4D4]"
                    onClick={() => onSelectOption(opt)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : null}

            {showDone ? (
              <div
                className="flex w-full items-center gap-2"
                role="status"
              >
                <AskDoneCheck reducedMotion={reducedMotion} />
                <span className="text-[15px] font-medium leading-[22px] text-[#0A0A0A]">
                  {ASK_COPY.changedThings(lastDoneApplied)}
                </span>
                {onUndo ? (
                  <button
                    type="button"
                    className="rounded-[6px] bg-black/[0.04] px-2.5 py-1 text-[12.5px] font-medium text-[#0A0A0A] transition-colors hover:bg-black/[0.08]"
                    onClick={onUndo}
                  >
                    {ASK_COPY.undo}
                  </button>
                ) : null}
                {left !== null ? (
                  <span className="ml-auto text-[12px] tabular-nums text-[#737373]">
                    {ASK_COPY.usageLeft(left)}
                  </span>
                ) : null}
              </div>
            ) : busy ? (
              <div className="flex items-center gap-2" role="status">
                <span className="flex gap-1" aria-hidden>
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className={cn(
                        "size-1.5 rounded-full bg-[#525252]",
                        !reducedMotion &&
                          "animate-[ask-shimmer_1s_ease-in-out_infinite]",
                      )}
                      style={!reducedMotion ? { animationDelay: `${i * 0.15}s` } : undefined}
                    />
                  ))}
                </span>
                <span className="text-[13px] text-[#737373]">
                  {statusLine ?? ASK_COPY.statusUpdating}
                </span>
              </div>
            ) : (
              <AskComposerField
                ref={composerRef}
                segments={segments}
                onChange={onSegmentsChange}
                placeholder={placeholder}
                disabled={!available || disabled}
                onSubmit={() => canSend && onSend()}
                highlightMentionHint={shiftMentionHintActive}
                onFocus={() => setInputFocused(true)}
                onBlur={() => setInputFocused(false)}
              />
            )}

            {error || partialMessage || attachmentError ? (
              <p className="text-[13px] text-[#B42318]" role="alert">
                {error ?? partialMessage ?? attachmentError}
              </p>
            ) : null}

            {!showDone ? (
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
                          "inline-flex size-8 shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] bg-white text-[#525252] transition-colors hover:border-[#D4D4D4] hover:text-[#0A0A0A]",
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
                      <kbd className="rounded border border-black/[0.07] bg-black/[0.04] px-1 text-[11px]">
                        ⇧
                      </kbd>
                      <span>+ click to mention</span>
                    </span>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {showUsageCount && !showDone && state === "idle" ? (
                    <span className="text-[12px] tabular-nums text-[#737373]">
                      {ASK_COPY.usageLeft(left!)}
                    </span>
                  ) : null}
                  {showStop ? (
                    <button
                      type="button"
                      className="min-h-11 rounded-full border border-[#E5E5E5] px-4 text-[14px] text-[#0A0A0A]"
                      onClick={onStop}
                    >
                      {ASK_COPY.stop}
                    </button>
                  ) : (
                    <button
                      type="submit"
                      aria-label={ASK_COPY.send}
                      disabled={!canSend}
                      className={cn(
                        "inline-flex size-8 items-center justify-center rounded-full transition-colors duration-200",
                        canSend
                          ? "bg-[#0A0A0A] hover:opacity-90"
                          : "bg-[#F5F5F5]",
                        isMobile && "min-h-11 min-w-11",
                      )}
                    >
                      <SendArrow active={canSend} />
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </div>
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