"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  type KeyboardEvent,
} from "react";
import {
  type ComposerSegment,
  createEmptyComposer,
  isComposerEmpty,
} from "@/lib/ask/composer";
import type { EditorDoc } from "@/editor/types";
import { cn } from "@/lib/utils";
import {
  mentionIconKind,
  mentionIconMarkup,
} from "./ask-mention-icon";

const MENTION_LIGHT =
  "inline-flex items-center gap-0.5 rounded-md bg-[#F3F3F1] px-1.5 py-0.5 text-[13px] font-medium text-[#0A0A0A] ring-1 ring-black/[0.08] align-baseline mx-0.5";
const MENTION_OBSIDIAN =
  "inline-flex items-center gap-0.5 rounded-md bg-white/[0.12] px-1.5 py-0.5 text-[13px] font-medium text-white ring-1 ring-white/[0.14] align-baseline mx-0.5";

type AskComposerFieldProps = {
  segments: ComposerSegment[];
  onChange: (segments: ComposerSegment[]) => void;
  placeholder: string;
  disabled?: boolean;
  onSubmit?: () => void;
  highlightMentionHint?: boolean;
  theme?: "light" | "obsidian";
  className?: string;
  compactTypography?: boolean;
  /** 16px type on mobile (<900px) to prevent iOS Safari focus zoom. */
  mobileTypography?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  doc?: EditorDoc;
  onComposerMentionHover?: (elementId: string | null) => void;
};

function mentionClass(theme: "light" | "obsidian") {
  return theme === "obsidian" ? MENTION_OBSIDIAN : MENTION_LIGHT;
}

export function escapeMentionLabelHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function mergeTextParts(segments: ComposerSegment[]): ComposerSegment[] {
  const out: ComposerSegment[] = [];
  for (const part of segments) {
    const prev = out[out.length - 1];
    if (part.type === "text" && prev?.type === "text") {
      prev.value += part.value;
    } else {
      out.push({ ...part });
    }
  }
  return out.length ? out : createEmptyComposer();
}

function parseEditorNode(root: HTMLElement): ComposerSegment[] {
  const parts: ComposerSegment[] = [];
  root.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      parts.push({ type: "text", value: node.textContent ?? "" });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    const id = node.dataset.mentionId;
    const label = node.dataset.mentionLabel;
    if (id && label) {
      parts.push({ type: "mention", elementId: id, label });
      return;
    }
    parts.push({ type: "text", value: node.textContent ?? "" });
  });
  return mergeTextParts(parts);
}

function segmentsToHtml(
  segments: ComposerSegment[],
  theme: "light" | "obsidian",
  doc?: EditorDoc,
): string {
  const mention = mentionClass(theme);
  const chipEnter =
    theme === "light" ? " studio-mention-chip-enter" : "";
  return segments
    .map((part) => {
      if (part.type === "mention") {
        const icon =
          doc && theme === "light"
            ? mentionIconMarkup(mentionIconKind(doc, part.elementId))
            : "";
        const safeLabel = escapeMentionLabelHtml(part.label);
        return `<span contenteditable="false" data-mention-id="${part.elementId}" data-mention-label="${safeLabel}" class="${mention}${chipEnter}">${icon}<span>@${safeLabel}</span></span>`;
      }
      return part.value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/\n/g, "<br>");
    })
    .join("");
}

export type AskComposerFieldHandle = {
  focus: () => void;
  insertMention: (elementId: string, label: string) => void;
};

export const AskComposerField = forwardRef<
  AskComposerFieldHandle,
  AskComposerFieldProps
>(function AskComposerField(
  {
    segments,
    onChange,
    placeholder,
    disabled,
    onSubmit,
    highlightMentionHint,
    theme = "light",
    className,
    compactTypography,
    mobileTypography = false,
    onFocus,
    onBlur,
    doc,
    onComposerMentionHover,
  },
  forwardRef,
) {
  const editorRef = useRef<HTMLDivElement>(null);
  const syncingRef = useRef(false);
  const lastHtml = useRef("");

  const syncFromSegments = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const html = segmentsToHtml(segments, theme, doc);
    if (html === lastHtml.current) return;
    syncingRef.current = true;
    lastHtml.current = html;
    el.innerHTML = html || "<br>";
    syncingRef.current = false;
  }, [segments, theme, doc]);

  useEffect(() => {
    syncFromSegments();
  }, [syncFromSegments]);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el || syncingRef.current) return;
    const parsed = parseEditorNode(el);
    lastHtml.current = segmentsToHtml(parsed, theme, doc);
    onChange(parsed);
  }, [onChange, theme, doc]);

  const insertMention = useCallback(
    (elementId: string, label: string) => {
      const el = editorRef.current;
      if (!el || disabled) return;
      el.focus();
      const selection = window.getSelection();
      if (!selection) return;
      const range =
        selection.rangeCount > 0
          ? selection.getRangeAt(0)
          : (() => {
              const r = document.createRange();
              r.selectNodeContents(el);
              r.collapse(false);
              return r;
            })();
      if (!el.contains(range.commonAncestorContainer)) {
        range.selectNodeContents(el);
        range.collapse(false);
      }
      const span = document.createElement("span");
      span.contentEditable = "false";
      span.dataset.mentionId = elementId;
      span.dataset.mentionLabel = label;
      span.className = `${mentionClass(theme)} studio-mention-chip-enter`;
      if (doc && theme === "light") {
        const safe = escapeMentionLabelHtml(label);
        span.innerHTML = `${mentionIconMarkup(mentionIconKind(doc, elementId))}<span>@${safe}</span>`;
      } else {
        span.textContent = `@${label}`;
      }
      range.insertNode(span);
      const space = document.createTextNode(" ");
      range.setStartAfter(span);
      range.insertNode(space);
      range.setStartAfter(space);
      range.collapse(true);
      selection.removeAllRanges();
      selection.addRange(range);
      emitChange();
    },
    [disabled, doc, emitChange, theme],
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      onSubmit?.();
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      (event.target as HTMLElement).blur();
    }
  };

  useImperativeHandle(
    forwardRef,
    () => ({
      focus: () => editorRef.current?.focus(),
      insertMention,
    }),
    [insertMention],
  );

  const empty = isComposerEmpty(segments);

  return (
    <div
      className={cn(
        "relative w-full",
        compactTypography ? "min-h-0" : "min-h-[22px]",
        className,
      )}
      data-mention-hint={highlightMentionHint ? "active" : undefined}
    >
      {empty ? (
        <span
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 flex items-center leading-[22px]",
            mobileTypography
              ? "text-[16px]"
              : compactTypography
                ? "text-[14px]"
                : "text-[14px]",
            theme === "obsidian" ? "text-[#8A8A86]" : "text-[#737373]",
          )}
          aria-hidden
        >
          {placeholder}
        </span>
      ) : null}
      <div
        ref={editorRef}
        role="textbox"
        aria-multiline="true"
        contentEditable={!disabled}
        suppressContentEditableWarning
        className={cn(
          "w-full outline-none",
          compactTypography
            ? cn(
                "min-h-0 py-0 leading-[22px]",
                mobileTypography
                  ? "text-[16px]"
                  : "text-[14px] min-[900px]:text-[14px]",
              )
            : cn(
                "min-h-[22px] max-h-[160px] overflow-y-auto py-0 leading-[22px]",
                mobileTypography
                  ? "text-[16px]"
                  : "text-[14px] min-[900px]:text-[14px]",
              ),
          theme === "obsidian" ? "text-[#FAF9F7]" : "text-[#0A0A0A]",
          disabled && "opacity-60",
        )}
        onInput={emitChange}
        onKeyDown={handleKeyDown}
        onFocus={onFocus}
        onBlur={onBlur}
        onMouseOver={(event) => {
          const chip = (event.target as HTMLElement).closest(
            "[data-mention-id]",
          );
          onComposerMentionHover?.(
            chip instanceof HTMLElement
              ? (chip.dataset.mentionId ?? null)
              : null,
          );
        }}
        onMouseLeave={(event) => {
          const related = event.relatedTarget as Node | null;
          if (related && event.currentTarget.contains(related)) return;
          onComposerMentionHover?.(null);
        }}
      />
    </div>
  );
});