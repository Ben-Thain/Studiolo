"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
} from "react";
import { ASK_COPY } from "@/lib/ask/copy";
import {
  composerRequestText,
  composerWithinLimit,
} from "@/lib/ask/composer";
import { siteMobileFloatingBottomCss } from "@/lib/site-shell/mobile-chrome";
import { MOBILE_ASK_STARTER_CHIPS } from "@/lib/ask/mobile-starter-chips";
import { resolveMobileIslandPhase } from "@/lib/ask/mobile-island-state";
import { visualViewportKeyboardLiftPx } from "@/lib/ask/mobile-visual-viewport";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icons";
import { AskComposerField, type AskComposerFieldHandle } from "./ask-composer-field";
import { AskDoneCheck } from "./ask-done-check";
import type { AskBarProps } from "./ask-bar";

const TRANSITION_MS = 200;
const TRANSITION_EASE = "ease-out";
const KEYBOARD_CLEARANCE_PX = 12;

export type AskMobileIslandProps = Omit<AskBarProps, "variant" | "pinExpanded"> & {
  expanded: boolean;
  onExpandedChange: (open: boolean) => void;
  tabBarVisible: boolean;
  blockLabel?: string | null;
  onPhaseChange?: (phase: ReturnType<typeof resolveMobileIslandPhase>) => void;
  onKeyboardLiftChange?: (liftPx: number) => void;
  onInputFocusedChange?: (focused: boolean) => void;
  onStarterPrompt?: (text: string) => void;
};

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

export function AskMobileIsland({
  expanded,
  onExpandedChange,
  tabBarVisible,
  blockLabel,
  onPhaseChange,
  onKeyboardLiftChange,
  onInputFocusedChange,
  onStarterPrompt,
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
  lastDoneApplied,
  showSelectionChip,
  selectionLabel,
  onClearSelection,
  onSend,
  onStop,
  onUndo,
  canUndo,
  disabled,
  reducedMotion = false,
  onDismissDone,
  onDoneCapsuleInteraction,
  onUndoHoverChange,
  doneDismissMs = 4000,
  doneDismissPaused = false,
  doneDismissKey = 0,
  onComposerMentionHover,
}: AskMobileIslandProps) {
  const shellRef = useRef<HTMLFormElement>(null);
  const localComposerRef = useRef<AskComposerFieldHandle>(null);
  const mergedComposerRef = composerRef ?? localComposerRef;

  const [keyboardLift, setKeyboardLift] = useState(0);
  const [inputFocused, setInputFocused] = useState(false);

  const busy = state === "sending" || state === "streaming";
  const phase = resolveMobileIslandPhase({
    uiExpanded: expanded,
    state,
    lastDoneApplied,
    error,
  });

  const keyboardMode = phase === "expanded";

  useEffect(() => {
    onPhaseChange?.(phase);
  }, [onPhaseChange, phase]);

  useEffect(() => {
    onKeyboardLiftChange?.(keyboardLift);
  }, [keyboardLift, onKeyboardLiftChange]);

  useEffect(() => {
    onInputFocusedChange?.(inputFocused);
  }, [inputFocused, onInputFocusedChange]);

  useEffect(() => {
    if (phase === "working") onExpandedChange(false);
  }, [phase, onExpandedChange]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const vv = window.visualViewport;
    const sync = () => {
      setKeyboardLift(
        visualViewportKeyboardLiftPx(window.innerHeight, vv ?? undefined),
      );
    };
    sync();
    vv?.addEventListener("resize", sync);
    vv?.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    return () => {
      vv?.removeEventListener("resize", sync);
      vv?.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
    };
  }, []);

  const requestText = composerRequestText(segments);
  const canSend =
    available &&
    !disabled &&
    !busy &&
    requestText.length > 0 &&
    composerWithinLimit(segments);

  const onSubmit = useCallback(
    (event: FormEvent) => {
      event.preventDefault();
      if (!canSend) return;
      onSend();
    },
    [canSend, onSend],
  );

  const baseBottom = useMemo(
    () => siteMobileFloatingBottomCss(tabBarVisible, 12),
    [tabBarVisible],
  );

  const restingLabel = blockLabel
    ? `Ask about ${blockLabel}…`
    : "Ask Studiolo…";

  const showErrorLine = phase === "error" && (error || partialMessage);
  const workingLine =
    statusLine ??
    (selectionLabel ? `Editing ${selectionLabel}…` : ASK_COPY.statusUpdating);

  const transition = reducedMotion
    ? undefined
    : `transform ${TRANSITION_MS}ms ${TRANSITION_EASE}, opacity ${TRANSITION_MS}ms ${TRANSITION_EASE}`;

  const handleDockBlurCapture = useCallback(
    (event: FocusEvent<HTMLFormElement>) => {
      const next = event.relatedTarget as Node | null;
      if (!next || !event.currentTarget.contains(next)) {
        setInputFocused(false);
      }
    },
    [],
  );

  const openExpandedFromUser = useCallback(() => {
    onExpandedChange(true);
    mergedComposerRef.current?.focus();
  }, [onExpandedChange, mergedComposerRef]);

  const keyboardTranslateY =
    keyboardLift > 0 ? keyboardLift + KEYBOARD_CLEARANCE_PX : 0;
  const wrapperTransform = `translate3d(0, ${-keyboardTranslateY}px, 0)`;

  const showStarterChips =
    phase === "expanded" &&
    keyboardMode &&
    requestText.length === 0 &&
  !busy;

  const focusComposerSync = useCallback(() => {
    onExpandedChange(true);
    mergedComposerRef.current?.focus();
  }, [onExpandedChange, mergedComposerRef]);

  const pillWidth =
    "w-[calc(100vw-24px)] max-w-[420px]";

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-50 flex flex-col items-center px-3 min-[900px]:hidden"
      style={{
        bottom: baseBottom,
        transform: wrapperTransform,
        transition,
        willChange: reducedMotion ? undefined : "transform",
      }}
    >
      {showStarterChips ? (
        <div
          className={cn(
            "pointer-events-auto mb-2 flex w-[calc(100vw-24px)] max-w-[420px] gap-2 overflow-x-auto pb-0.5",
            reducedMotion
              ? "opacity-100"
              : "animate-[ask-mobile-island-content-in_140ms_ease-out_both]",
          )}
        >
          {MOBILE_ASK_STARTER_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              className="shrink-0 touch-manipulation rounded-full border border-black/[0.08] bg-[#FFFFFF] px-3 py-2 text-[13px] font-medium text-[#0A0A0A] active:bg-black/[0.04]"
              onClick={() => onStarterPrompt?.(chip.prompt)}
            >
              {chip.label}
            </button>
          ))}
        </div>
      ) : null}

      <form
        ref={shellRef}
        data-ask-dock=""
        aria-label={ASK_COPY.landmark}
        aria-expanded={phase === "expanded"}
        onSubmit={onSubmit}
        onBlurCapture={handleDockBlurCapture}
        style={{ transition }}
        className={cn(
          "pointer-events-auto relative flex touch-manipulation items-center overflow-hidden border border-black/[0.08] bg-[#FFFFFF] font-[family-name:var(--font-inter)] text-[#0A0A0A] shadow-[0_8px_28px_rgba(10,10,10,0.08)]",
          pillWidth,
          phase === "resting" && "h-11 justify-center rounded-full px-4",
          phase === "expanded" && "h-[52px] rounded-full px-3",
          (phase === "working" || phase === "done" || phase === "error") &&
            "h-10 justify-center rounded-full px-3",
          phase === "done" && "h-[42px]",
        )}
      >
        {phase === "resting" ? (
          <button
            type="button"
            className="flex w-full touch-manipulation items-center justify-center gap-2 text-[15px] font-medium tracking-[-0.01em]"
            onClick={focusComposerSync}
          >
            <AskSparkle className="shrink-0 text-[#737373]" />
            <span className="truncate">{restingLabel}</span>
            {showSelectionChip && blockLabel && onClearSelection ? (
              <button
                type="button"
                aria-label="Clear scoped Ask"
                className="inline-flex size-6 shrink-0 touch-manipulation items-center justify-center rounded-full text-[#737373]"
                onClick={(event) => {
                  event.stopPropagation();
                  onClearSelection();
                }}
              >
                <Icon name="plus" size={10} className="rotate-45" />
              </button>
            ) : null}
          </button>
        ) : null}

        {phase === "expanded" ? (
          <>
            <div className="flex h-full w-full min-w-0 items-center gap-2">
              <div className="min-w-0 flex-1 text-[16px] leading-[22px]">
                <AskComposerField
                  ref={mergedComposerRef}
                  segments={segments}
                  onChange={onSegmentsChange}
                  placeholder={
                    !available ? ASK_COPY.placeholderUnavailable : ASK_COPY.placeholder
                  }
                  disabled={!available || disabled || busy}
                  onSubmit={() => canSend && onSend()}
                  theme="light"
                  mobileTypography
                  className="min-w-0"
                  doc={doc}
                  onComposerMentionHover={onComposerMentionHover}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setInputFocused(false)}
                />
              </div>
              <button
                type="button"
                aria-label="Close Ask"
                className="inline-flex size-9 shrink-0 touch-manipulation items-center justify-center rounded-full text-[#737373] active:bg-black/[0.04]"
                onClick={() => {
                  onExpandedChange(false);
                  if (document.activeElement instanceof HTMLElement) {
                    document.activeElement.blur();
                  }
                }}
              >
                <Icon name="plus" size={14} className="rotate-45" />
              </button>
              <button
                type="submit"
                aria-label={ASK_COPY.send}
                disabled={!canSend}
                className={cn(
                  "inline-flex size-9 shrink-0 touch-manipulation items-center justify-center rounded-full bg-[#0A0A0A]",
                  canSend ? "opacity-100" : "opacity-40",
                )}
              >
                <SendArrow active={canSend} />
              </button>
            </div>
          </>
        ) : null}

        {phase === "working" ? (
          <div className="flex h-full w-full items-center gap-2.5" role="status">
            <span
              className={cn(
                "size-2 shrink-0 rounded-full bg-[#111111]",
                !reducedMotion && "animate-pulse",
              )}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate text-[13px] font-medium tracking-[-0.01em]">
              {workingLine}
            </span>
            <button
              type="button"
              className="shrink-0 touch-manipulation rounded-full bg-black/[0.06] px-2.5 py-1 text-[12px] font-medium"
              onClick={onStop}
            >
              {ASK_COPY.stop}
            </button>
          </div>
        ) : null}

        {phase === "done" ? (
          <>
            <span
              key={doneDismissKey}
              aria-hidden
              className="pointer-events-none absolute bottom-0 left-3 right-3 z-10 h-[1.5px] origin-left bg-[#0A0A0A]/20"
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
              className="flex h-full w-full items-center gap-2"
              role="status"
              onPointerEnter={() => onDoneCapsuleInteraction?.(true)}
              onPointerLeave={() => onDoneCapsuleInteraction?.(false)}
            >
              <AskDoneCheck reducedMotion={reducedMotion} />
              <span className="text-[13px] font-medium">Done</span>
              {onUndo && canUndo ? (
                <button
                  type="button"
                  className="ml-auto touch-manipulation rounded-md px-2 py-1 text-[13px] font-medium transition-colors active:bg-black/[0.04]"
                  onClick={onUndo}
                  onPointerEnter={() => onUndoHoverChange?.(true)}
                  onPointerLeave={() => onUndoHoverChange?.(false)}
                >
                  {ASK_COPY.undo}
                </button>
              ) : null}
              {onDismissDone ? (
                <button
                  type="button"
                  className="inline-flex size-7 touch-manipulation items-center justify-center rounded-full text-[#737373]"
                  aria-label={ASK_COPY.close}
                  onClick={onDismissDone}
                >
                  <Icon name="plus" size={14} className="rotate-45" />
                </button>
              ) : null}
            </div>
          </>
        ) : null}

        {phase === "error" ? (
          <div
            className="flex h-full w-full items-center gap-2 text-[12px]"
            role="alert"
          >
            <span className="min-w-0 flex-1 truncate text-[#B91C1C]">
              {showErrorLine ? error ?? partialMessage : ASK_COPY.provider}
            </span>
            <button
              type="button"
              className="shrink-0 touch-manipulation rounded-full bg-black/[0.06] px-2.5 py-1 font-medium"
              onClick={() => {
                onDismissDone?.();
                openExpandedFromUser();
              }}
            >
              Retry
            </button>
            <button
              type="button"
              className="shrink-0 touch-manipulation rounded-full px-1 font-medium text-[#737373]"
              aria-label={ASK_COPY.close}
              onClick={onDismissDone}
            >
              <Icon name="plus" size={14} className="rotate-45" />
            </button>
          </div>
        ) : null}
      </form>
    </div>
  );
}

function AskSparkle({ className }: { className?: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden
      className={className}
    >
      <path
        d="M8 1.5l.9 3.1L12 5.5 8.9 6.4 8 9.5l-.9-3.1L4 5.5l3.1-.9L8 1.5ZM3 10l.55 1.85L5.4 12.4l-1.85.55L3 15l-.55-1.85L.6 12.4l1.85-.55L3 10Zm10 0l.55 1.85 1.85.55-1.85.55L13 15l-.55-1.85-1.85-.55 1.85-.55L13 10Z"
        fill="currentColor"
      />
    </svg>
  );
}