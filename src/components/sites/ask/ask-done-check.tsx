"use client";

import { cn } from "@/lib/utils";

type AskDoneCheckProps = {
  reducedMotion: boolean;
  className?: string;
};

export function AskDoneCheck({ reducedMotion, className }: AskDoneCheckProps) {
  return (
    <span
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A]",
        !reducedMotion && "animate-[ask-check-pop_380ms_cubic-bezier(.34,1.2,.5,1)_forwards]",
        className,
      )}
      aria-hidden
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        className={cn(
          !reducedMotion &&
            "animate-[ask-check-draw_320ms_ease-out_80ms_forwards] [stroke-dasharray:20] [stroke-dashoffset:20]",
        )}
      >
        <path
          d="M4 8.2 6.8 11 12 5"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}