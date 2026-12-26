"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { IconButton } from "@/components/ui/icon-button";
import { Menu } from "@/components/ui/menu";
import { ASK_CLASSES, ASK_COPY } from "@/lib/ask/copy";
import { ASK_MAX_REQUEST_CHARS } from "@/lib/ask/constants";
import { cn } from "@/lib/utils";
import type { AskControllerState } from "./use-ask-controller";
import type { AskAttachmentItem } from "./use-ask-attachments";
import type { EditorDoc } from "@/editor/types";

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
  request: string;
  onRequestChange: (value: string) => void;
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
};

function placeholderFor(props: Pick<
  AskBarProps,
  "available" | "state" | "showSelectionChip" | "question"
>) {
  if (!props.available) return ASK_COPY.placeholderUnavailable;
  if (props.state === "asking" || props.question) {
    return ASK_COPY.placeholderAsking;
  }
  if (props.showSelectionChip) return ASK_COPY.placeholderSelection;
  return ASK_COPY.placeholder;
}

export function AskBar({
  variant = "desktop",
  doc,
  request,
  onRequestChange,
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
  canUndo,
  disabled,
}: AskBarProps) {
  const formId = useId();
  const inputId = `${formId}-input`;
  const fileRef = useRef<HTMLInputElement>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);

  const busy =
    state === "sending" || state === "streaming" || state === "asking";
  const showStop = state === "streaming" || state === "sending";
  const showSuggestions =
    state === "idle" &&
    available &&
    !request.trim() &&
    askOptions.length === 0;

  const charsLeft = ASK_MAX_REQUEST_CHARS - request.length;
  const canSend =
    available &&
    !disabled &&
    !busy &&
    !isUploading &&
    request.trim().length > 0 &&
    charsLeft >= 0 &&
    attachments.every(
      (row) => row.state === "ready" || row.state === "failed",
    ) &&
    attachments.every((row) => row.state !== "failed");

  const placeholder = placeholderFor({
    available,
    state,
    showSelectionChip,
    question,
  });

  const usageLabel = useMemo(() => {
    if (used === null || limit === null) return null;
    return ASK_COPY.usageToday(used, limit);
  }, [used, limit]);

  const onSubmit = useCallback(
    (event: FormEvent) => {
      event.preventDefault();
      if (!canSend) return;
      onSend();
    },
    [canSend, onSend],
  );

  const isMobile = variant === "mobile";

  return (
    <>
      <form
        aria-label={ASK_COPY.landmark}
        onSubmit={onSubmit}
        className={cn(
          ASK_CLASSES.bar,
          "w-full max-w-[720px]",
          isMobile && "max-w-none",
        )}
      >
        <div className={ASK_CLASSES.barInner}>
          {(showSelectionChip || attachments.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {showSelectionChip ? (
                <span className={ASK_CLASSES.chip}>
                  <span className="truncate">
                    {selectionLabel ?? ASK_COPY.selectionChip}
                  </span>
                  {onClearSelection ? (
                    <button
                      type="button"
                      className={ASK_CLASSES.chipDismiss}
                      aria-label="Clear selection"
                      onClick={onClearSelection}
                    >
                      <Icon name="plus" size={14} className="rotate-45" />
                    </button>
                  ) : null}
                </span>
              ) : null}
              {attachments.map((item, index) => (
                <span key={item.ref} className={ASK_CLASSES.thumb}>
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
                  {item.state === "uploading" ? (
                    <span className="absolute inset-0 flex items-center justify-center bg-bg/70 text-[11px] text-ink-2">
                      {item.progress}%
                    </span>
                  ) : null}
                  {item.state === "failed" ? (
                    <button
                      type="button"
                      className="absolute inset-0 flex items-center justify-center bg-bg/80 text-[11px] text-error"
                      onClick={() => {
                        const input = document.createElement("input");
                        input.type = "file";
                        input.accept = "image/*";
                        input.onchange = () => {
                          const file = input.files?.[0];
                          if (file) onAddFiles([file]);
                          else onRemoveAttachment(index);
                        };
                        input.click();
                      }}
                    >
                      {ASK_COPY.retryUpload}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    aria-label={ASK_COPY.removePhoto}
                    className="absolute -right-1 -top-1 inline-flex size-5 items-center justify-center rounded-full border border-line bg-bg text-ink-3 shadow-pop"
                    onClick={() => onRemoveAttachment(index)}
                  >
                    <Icon name="plus" size={10} className="rotate-45" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {question && state === "asking" ? (
            <p className="text-[14px] leading-5 text-ink">
              <span className="text-ink-3">{ASK_COPY.askFollowUp}: </span>
              {question}
            </p>
          ) : null}

          {askOptions.length > 0 && state === "asking" ? (
            <div className="flex flex-wrap gap-1.5">
              {askOptions.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={ASK_CLASSES.suggestion}
                  onClick={() => onSelectOption(opt)}
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : null}

          {showSuggestions ? (
            <div className="flex flex-wrap gap-1.5">
              {ASK_COPY.suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className={ASK_CLASSES.suggestion}
                  onClick={() => onRequestChange(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          ) : null}

          <label htmlFor={inputId} className="sr-only">
            {ASK_COPY.landmark}
          </label>
          <textarea
            id={inputId}
            rows={isMobile ? 2 : 1}
            value={request}
            disabled={!available || disabled || busy}
            maxLength={ASK_MAX_REQUEST_CHARS}
            placeholder={placeholder}
            onChange={(event) => onRequestChange(event.target.value)}
            className={cn(
              ASK_CLASSES.input,
              isMobile && "min-h-[44px]",
            )}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                if (canSend) onSend();
              }
            }}
          />

          <div className="flex items-center gap-1">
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
                <IconButton
                  label={ASK_COPY.addMenu}
                  size={isMobile ? "touch" : "desktop"}
                  type="button"
                  disabled={!canAddAttachments || !available || busy}
                  className={ASK_CLASSES.touchTarget}
                >
                  <Icon name="plus" size={18} />
                </IconButton>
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

            <div className="flex flex-1 items-center gap-2">
              {statusLine ? (
                <p
                  className={cn(
                    ASK_CLASSES.status,
                    "flex-1 truncate",
                    error && ASK_CLASSES.statusError,
                  )}
                >
                  {statusLine}
                </p>
              ) : (
                <span className="flex-1" />
              )}
              {usageLabel && state === "idle" ? (
                <span className={cn(ASK_CLASSES.status, "hidden sm:inline")}>
                  {usageLabel}
                </span>
              ) : null}
              {state === "done" && lastDoneApplied > 0 ? (
                <span className={ASK_CLASSES.status}>
                  {ASK_COPY.done(lastDoneApplied)}
                </span>
              ) : null}
              {partialMessage ? (
                <span className={ASK_CLASSES.statusError}>{partialMessage}</span>
              ) : null}
              {attachmentError ? (
                <span className={ASK_CLASSES.statusError}>
                  {attachmentError}
                </span>
              ) : null}
              {error ? (
                <span className={ASK_CLASSES.statusError}>{error}</span>
              ) : null}
            </div>

            {canUndo && onUndo ? (
              <Button
                variant="ghost"
                size={isMobile ? "touch" : "desktop"}
                type="button"
                onClick={onUndo}
              >
                {ASK_COPY.undo}
              </Button>
            ) : null}

            {showStop ? (
              <Button
                variant="secondary"
                size={isMobile ? "touch" : "desktop"}
                type="button"
                onClick={onStop}
              >
                {ASK_COPY.stop}
              </Button>
            ) : (
              <Button
                variant="primary"
                size={isMobile ? "touch" : "desktop"}
                type="submit"
                disabled={!canSend}
              >
                {ASK_COPY.send}
              </Button>
            )}
          </div>
        </div>
      </form>

      <AskAssetPicker
        open={libraryOpen}
        onClose={() => setLibraryOpen(false)}
        doc={doc}
        onPick={onPickLibraryAsset}
      />
    </>
  );
}