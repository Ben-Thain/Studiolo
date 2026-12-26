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
        "inline-flex size-[22px] shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] opacity-100",
        !reducedMotion &&
          "animate-[ask-check-pop_380ms_cubic-bezier(.34,1.2,.5,1)_forwards]",
        className,
      )}
      aria-hidden
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 16 16"
        className={cn(
          !reducedMotion &&
            "animate-[ask-check-draw_320ms_ease-out_80ms_forwards] [stroke-dasharray:22] [stroke-dashoffset:22]",
        )}
      >
        <path
          d="M4 8.2 6.8 11 12 5"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={reducedMotion ? { strokeDashoffset: 0 } : undefined}
        />
      </svg>
    </span>
  );
}