"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ASK_COPY } from "@/lib/ask/copy";
import {
  composerRequestText,
  composerWithinLimit,
} from "@/lib/ask/composer";
import { mobileAskIslandBaseBottomCss } from "@/lib/ask/mobile-island-chrome";
import {
  mobileIslandRubberBandOffset,
  shouldCollapseMobileIslandSwipe,
} from "@/lib/ask/mobile-island-gesture";
import { resolveMobileIslandPhase } from "@/lib/ask/mobile-island-state";
import { visualViewportKeyboardLiftPx } from "@/lib/ask/mobile-visual-viewport";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icons";
import { AskComposerField, type AskComposerFieldHandle } from "./ask-composer-field";
import { AskDoneCheck } from "./ask-done-check";
import type { AskBarProps } from "./ask-bar";

const ISLAND_MORPH_MS = 280;
const ISLAND_EASE = "cubic-bezier(0.32, 1.12, 0.42, 1)";
const WRAPPER_SPRING_MS = 240;
const KEYBOARD_CLEARANCE_PX = 12;
const ISLAND_SHADOW =
  "0 8px 28px rgba(10, 10, 10, 0.12), 0 1px 2px rgba(10, 10, 10, 0.06)";

export type AskMobileIslandProps = Omit<AskBarProps, "variant" | "pinExpanded"> & {
  expanded: boolean;
  onExpandedChange: (open: boolean) => void;
  tabBarVisible: boolean;
  blockActionBarVisible: boolean;
  blockLabel?: string | null;
  onPhaseChange?: (phase: ReturnType<typeof resolveMobileIslandPhase>) => void;
  onKeyboardLiftChange?: (liftPx: number) => void;
  onInputFocusedChange?: (focused: boolean) => void;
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
  blockActionBarVisible,
  blockLabel,
  onPhaseChange,
  onKeyboardLiftChange,
  onInputFocusedChange,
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
  const contentId = useId();
  const shellRef = useRef<HTMLFormElement>(null);
  const localComposerRef = useRef<AskComposerFieldHandle>(null);
  const mergedComposerRef = composerRef ?? localComposerRef;

  const [keyboardLift, setKeyboardLift] = useState(0);
  const [inputFocused, setInputFocused] = useState(false);
  const [pressSquish, setPressSquish] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
  } | null>(null);

  const busy = state === "sending" || state === "streaming";
  const phase = resolveMobileIslandPhase({
    uiExpanded: expanded,
    state,
    lastDoneApplied,
    error,
  });

  const keyboardMode =
    phase === "expanded" && (keyboardLift > 0 || inputFocused);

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
    () =>
      mobileAskIslandBaseBottomCss({
        tabBarVisible,
        blockActionBarVisible:
          blockActionBarVisible && phase === "resting",
      }),
    [tabBarVisible, blockActionBarVisible, phase],
  );

  const restingLabel = blockLabel ? `Ask · ${blockLabel}` : "Ask";

  const showErrorLine = phase === "error" && (error || partialMessage);
  const workingLine =
    statusLine ??
    (selectionLabel ? `Editing ${selectionLabel}…` : ASK_COPY.statusUpdating);

  const shellSizeClass = useMemo(() => {
    if (phase === "expanded" && keyboardMode) {
      return "h-[52px] w-[calc(100vw-24px)] max-w-[420px] rounded-full px-3";
    }
    switch (phase) {
      case "resting":
        return cn(
          "h-11 min-w-[136px] max-w-[240px] rounded-full px-4",
          blockLabel ? "w-[min(240px,calc(100vw-32px))]" : "w-[136px]",
        );
      case "expanded":
        return "w-[calc(100vw-24px)] max-w-[420px] rounded-[26px] px-3 pb-3 pt-2";
      case "working":
        return "h-10 w-[190px] max-w-[calc(100vw-32px)] rounded-full px-4";
      case "done":
        return "h-[42px] w-[min(176px,calc(100vw-32px))] rounded-full px-3.5";
      case "error":
        return "h-11 w-[min(280px,calc(100vw-32px))] rounded-full px-3.5";
      default:
        return "rounded-full";
    }
  }, [phase, blockLabel, keyboardMode]);

  const morphStyle = reducedMotion
    ? undefined
    : {
        transition: `width ${ISLAND_MORPH_MS}ms ${ISLAND_EASE}, height ${ISLAND_MORPH_MS}ms ${ISLAND_EASE}, border-radius ${ISLAND_MORPH_MS}ms ${ISLAND_EASE}`,
      };

  const handleDockBlurCapture = useCallback(
    (event: FocusEvent<HTMLFormElement>) => {
      const next = event.relatedTarget as Node | null;
      if (!next || !event.currentTarget.contains(next)) {
        setInputFocused(false);
      }
    },
    [],
  );

  const onDragPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (phase !== "expanded" || keyboardMode) return;
      setIsDragging(true);
      dragRef.current = {
        pointerId: event.pointerId,
        startY: event.clientY,
        lastY: event.clientY,
        lastTime: event.timeStamp,
        velocityY: 0,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [phase, keyboardMode],
  );

  const onDragPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const delta = event.clientY - drag.startY;
      const dy = event.clientY - drag.lastY;
      const dt = Math.max(1, event.timeStamp - drag.lastTime);
      drag.velocityY = dy / dt;
      drag.lastY = event.clientY;
      drag.lastTime = event.timeStamp;
      setDragOffsetY(mobileIslandRubberBandOffset(delta));
    },
    [],
  );

  const onDragPointerEnd = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const delta = event.clientY - drag.startY;
      const velocityY = drag.velocityY;
      dragRef.current = null;
      setIsDragging(false);
      setDragOffsetY(0);
      if (shouldCollapseMobileIslandSwipe(delta, velocityY)) {
        onExpandedChange(false);
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        /* already released */
      }
    },
    [onExpandedChange, mergedComposerRef],
  );

  const openExpandedFromUser = useCallback(() => {
    onExpandedChange(true);
    mergedComposerRef.current?.focus();
  }, [onExpandedChange, mergedComposerRef]);

  const contentEnter = cn(
    !reducedMotion && "animate-[ask-mobile-island-content-in_140ms_ease-out_both]",
  );

  const keyboardTranslateY =
    keyboardLift > 0 ? keyboardLift + KEYBOARD_CLEARANCE_PX : 0;
  const wrapperTransform = `translate3d(0, ${-(keyboardTranslateY + dragOffsetY)}px, 0) scale(${
    pressSquish && phase === "resting" ? 0.96 : 1
  })`;

  const wrapperTransition = reducedMotion
    ? undefined
    : isDragging
      ? "none"
      : `transform ${WRAPPER_SPRING_MS}ms ${ISLAND_EASE}`;

  const composerMountHidden =
    phase === "resting" ||
    phase === "working" ||
    phase === "done" ||
    phase === "error";

  const composerRow = (
    <div
      className={cn(
        "flex min-w-0 flex-1 items-center gap-2",
        keyboardMode ? "h-full" : "items-end",
      )}
    >
      {keyboardMode && showSelectionChip && selectionLabel ? (
        <span className="inline-flex max-w-[38%] shrink-0 items-center gap-0.5 rounded-full bg-[#F3F3F1] px-2 py-0.5 text-[11px] text-[#525252] ring-1 ring-black/[0.08]">
          <span className="truncate">{selectionLabel}</span>
          {onClearSelection ? (
            <button
              type="button"
              className="inline-flex size-4 shrink-0 items-center justify-center rounded-full text-[#737373]"
              aria-label="Clear selection"
              onClick={onClearSelection}
            >
              <Icon name="plus" size={8} className="rotate-45" />
            </button>
          ) : null}
        </span>
      ) : null}
      <div
        className={cn(
          "min-w-0 flex-1 text-[16px] leading-[22px]",
          composerMountHidden &&
            "pointer-events-none absolute left-0 top-0 h-px w-px overflow-hidden opacity-0",
        )}
        aria-hidden={composerMountHidden}
      >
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
        type="submit"
        aria-label={ASK_COPY.send}
        disabled={!canSend}
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] transition-opacity",
          keyboardMode ? "size-9" : "size-10",
          canSend ? "opacity-100" : "opacity-40",
          composerMountHidden && "hidden",
        )}
      >
        <SendArrow active={canSend} />
      </button>
    </div>
  );

  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-3 min-[900px]:hidden"
      style={{
        bottom: baseBottom,
        transform: wrapperTransform,
        transition: wrapperTransition,
        willChange: reducedMotion ? undefined : "transform",
      }}
    >
      <form
        ref={shellRef}
        data-ask-dock=""
        aria-label={ASK_COPY.landmark}
        aria-expanded={phase === "expanded"}
        aria-controls={phase === "expanded" ? contentId : undefined}
        onSubmit={onSubmit}
        onBlurCapture={handleDockBlurCapture}
        style={morphStyle}
        className={cn(
          "pointer-events-auto relative flex overflow-hidden bg-[#FFFFFF] font-[family-name:var(--font-inter)] text-[#0A0A0A]",
          "border border-black/[0.08]",
          shellSizeClass,
          phase === "expanded" && keyboardMode && "items-center",
          pressSquish && phase === "resting" && !reducedMotion && "duration-80",
        )}
        onPointerDown={() => {
          if (phase === "resting") {
            setPressSquish(true);
            window.setTimeout(() => setPressSquish(false), 80);
          }
        }}
      >
        <IslandShadow style={{ boxShadow: ISLAND_SHADOW }} />

        {(phase === "resting" || composerMountHidden) && composerRow}

        {phase === "resting" ? (
          <button
            type="button"
            className={cn(
              "absolute inset-0 flex items-center justify-center gap-2 text-[13px] font-medium tracking-[-0.01em]",
              contentEnter,
            )}
            onClick={openExpandedFromUser}
          >
            <Icon name="text" size={16} className="shrink-0 text-[#525252]" />
            <span className="truncate">{restingLabel}</span>
          </button>
        ) : null}

        {phase === "expanded" ? (
          <div
            id={contentId}
            className={cn(
              "flex w-full flex-col gap-2",
              keyboardMode && "h-full justify-center gap-0",
              !keyboardMode && contentEnter,
            )}
          >
            {!keyboardMode ? (
              <div
                className="flex cursor-grab touch-none flex-col items-center gap-2 active:cursor-grabbing"
                onPointerDown={onDragPointerDown}
                onPointerMove={onDragPointerMove}
                onPointerUp={onDragPointerEnd}
                onPointerCancel={onDragPointerEnd}
              >
                <span
                  className="mt-0.5 h-[3px] w-8 shrink-0 rounded-full bg-black/15"
                  aria-hidden
                />
                {showSelectionChip && selectionLabel ? (
                  <span className="inline-flex max-w-full items-center gap-1 self-start rounded-md bg-[#F3F3F1] px-2 py-1 text-[12px] text-[#0A0A0A] ring-1 ring-black/[0.08]">
                    <span className="truncate">{selectionLabel}</span>
                    {onClearSelection ? (
                      <button
                        type="button"
                        className="inline-flex size-5 items-center justify-center rounded-md text-[#737373]"
                        aria-label="Clear selection"
                        onClick={onClearSelection}
                      >
                        <Icon name="plus" size={10} className="rotate-45" />
                      </button>
                    ) : null}
                  </span>
                ) : null}
              </div>
            ) : null}

            {!keyboardMode && question && state === "asking" ? (
              <p className="px-0.5 text-[14px] leading-5 text-[#0A0A0A]">
                <span className="text-[#737373]">{ASK_COPY.askFollowUp}: </span>
                {question}
              </p>
            ) : null}

            {!keyboardMode && askOptions.length > 0 && state === "asking" ? (
              <div className="flex flex-wrap gap-2 px-0.5">
                {askOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    className="min-h-10 rounded-full border border-black/[0.08] bg-[#F3F3F1] px-3 py-1.5 text-[13px] text-[#0A0A0A]"
                    onClick={() => onSelectOption(opt)}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : null}

            {!composerMountHidden ? composerRow : null}

            {!keyboardMode && (error || partialMessage) ? (
              <p className="px-0.5 text-[13px] text-[#F87171]" role="alert">
                {error ?? partialMessage}
              </p>
            ) : null}
          </div>
        ) : null}

        {phase === "working" ? (
          <div
            className={cn("flex h-full w-full items-center gap-2.5", contentEnter)}
            role="status"
          >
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
              className="shrink-0 rounded-full bg-black/[0.06] px-2.5 py-1 text-[12px] font-medium"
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
              className={cn(
                "flex h-full w-full items-center gap-2",
                contentEnter,
              )}
              role="status"
              onPointerEnter={() => onDoneCapsuleInteraction?.(true)}
              onPointerLeave={() => onDoneCapsuleInteraction?.(false)}
            >
              <AskDoneCheck reducedMotion={reducedMotion} />
              <span className="text-[13px] font-medium">Done</span>
              {onUndo && canUndo ? (
                <button
                  type="button"
                  className="ml-auto rounded-md px-2 py-1 text-[13px] font-medium transition-colors active:bg-black/[0.06]"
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
                  className="inline-flex size-7 items-center justify-center rounded-full text-[#737373]"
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
            className={cn(
              "flex h-full w-full items-center gap-2 text-[12px]",
              contentEnter,
            )}
            role="alert"
          >
            <span className="min-w-0 flex-1 truncate text-[#B91C1C]">
              {showErrorLine ? error ?? partialMessage : ASK_COPY.provider}
            </span>
            <button
              type="button"
              className="shrink-0 rounded-full bg-black/[0.06] px-2.5 py-1 font-medium"
              onClick={() => {
                onDismissDone?.();
                openExpandedFromUser();
              }}
            >
              Retry
            </button>
            <button
              type="button"
              className="shrink-0 rounded-full px-1 font-medium text-[#737373]"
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

function IslandShadow({
  style,
}: {
  style: { boxShadow: string };
}) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0 rounded-[inherit]"
      style={style}
    />
  );
}