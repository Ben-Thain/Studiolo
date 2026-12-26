"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { cn } from "@/lib/utils";

type SegmentedOption = {
  value: string;
  label: string;
};

type SegmentedProps = {
  label: string;
  value: string;
  options: SegmentedOption[];
  onChange: (value: string) => void;
  bare?: boolean;
  compact?: boolean;
  /** Editor layout toggle — quiet inset track, no outer border. */
  quiet?: boolean;
  disabled?: boolean;
  forceState?: "hover" | "focus" | "active" | "disabled";
};

export function Segmented({
  label,
  value,
  options,
  onChange,
  bare = false,
  compact = false,
  quiet = false,
  disabled = false,
  forceState,
}: SegmentedProps) {
  const baseId = useId();
  const pending = useRef<string | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState({ left: 0, width: 0 });

  useLayoutEffect(() => {
    if (!quiet) return;
    const track = trackRef.current;
    if (!track) return;
    const selected = track.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!selected) return;
    const trackRect = track.getBoundingClientRect();
    const buttonRect = selected.getBoundingClientRect();
    setThumb({
      left: buttonRect.left - trackRect.left,
      width: buttonRect.width,
    });
  }, [value, quiet, options]);

  useEffect(() => {
    if (!pending.current) return;
    const next = pending.current;
    pending.current = null;
    document.getElementById(`${baseId}-${next}`)?.focus();
  }, [value, baseId]);

  function move(nextIndex: number) {
    const next = options[nextIndex];
    if (!next || next.value === value) {
      document
        .getElementById(`${baseId}-${options[nextIndex]?.value ?? value}`)
        ?.focus();
      return;
    }
    pending.current = next.value;
    onChange(next.value);
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const index = Math.max(
      0,
      options.findIndex((option) => option.value === value),
    );
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      move((index + 1) % options.length);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      move((index - 1 + options.length) % options.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      move(0);
    } else if (event.key === "End") {
      event.preventDefault();
      move(options.length - 1);
    }
  }

  const isDisabled = disabled || forceState === "disabled";

  return (
    <div
      ref={quiet ? trackRef : undefined}
      role="radiogroup"
      aria-label={label}
      aria-disabled={isDisabled || undefined}
      data-force-state={forceState}
      onKeyDown={isDisabled ? undefined : onKey}
      className={cn(
        "relative inline-flex items-center",
        compact ? "h-[26px]" : "h-8",
        quiet
          ? "rounded-[8px] bg-black/[0.04] p-0.5"
          : bare
            ? ""
            : "rounded-control border border-line bg-bg p-0.5",
      )}
    >
      {quiet && thumb.width > 0 ? (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-0.5 top-0.5 rounded-[6px] bg-white shadow-[0_1px_2px_rgba(10,10,10,0.06)] transition-[transform,width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
          style={{
            width: thumb.width,
            transform: `translateX(${thumb.left}px)`,
          }}
        />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            id={`${baseId}-${option.value}`}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={isDisabled ? -1 : selected ? 0 : -1}
            disabled={isDisabled}
            onClick={() => {
              if (!isDisabled) onChange(option.value);
            }}
            className={cn(
              "px-3 text-[13px] leading-5",
              quiet
                ? cn(
                    "rounded-[6px] active:bg-white/80",
                    compact ? "h-[26px]" : "h-7",
                  )
                : cn(
                    "rounded-control-inner text-sm active:bg-fill-selected",
                    compact ? "h-[26px]" : bare ? "h-8" : "h-7",
                  ),
              isDisabled
                ? "relative z-[1] bg-transparent font-normal text-ink-4"
                : selected
                  ? quiet
                    ? "relative z-[1] bg-transparent font-medium text-[#0A0A0A]"
                    : "bg-fill-selected font-medium text-ink"
                  : cn(
                      quiet && "relative z-[1]",
                      quiet
                        ? "font-normal text-[#525252] hover:text-[#0A0A0A]"
                        : "font-normal text-ink-2 hover:bg-fill-hover",
                      !quiet && forceState === "active" && "bg-surface-2",
                    ),
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
