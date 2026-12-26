"use client";

import { cn } from "@/lib/utils";

type StudioApertureProps = {
  active?: boolean;
  working?: boolean;
  reducedMotion?: boolean;
  className?: string;
};

export function StudioAperture({
  active,
  working,
  reducedMotion,
  className,
}: StudioApertureProps) {
  if (working) {
    return (
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        aria-hidden
        className={cn("size-4 shrink-0 text-[#0A0A0A]", className)}
      >
        <circle
          cx="8"
          cy="8"
          r="5.25"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeDasharray="8 20"
          className={
            reducedMotion ? undefined : "origin-center animate-[studio-orbit_900ms_linear_infinite]"
          }
        />
        <circle
          cx="8"
          cy="8"
          r="2.25"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeOpacity="0.35"
        />
      </svg>
    );
  }

  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden
      className={cn(
        "size-4 shrink-0 text-[#525252] transition-[transform,color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:text-[#0A0A0A] group-focus-within:text-[#0A0A0A] group-hover:rotate-45 group-focus-within:rotate-45",
        active && "text-[#0A0A0A] rotate-45",
        reducedMotion && "transition-none group-hover:rotate-0 group-focus-within:rotate-0",
        className,
      )}
    >
      <path
        d="M8 1.2 9.55 6.45 14.8 8 9.55 9.55 8 14.8 6.45 9.55 1.2 8 6.45 6.45Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M8 3.4v9.2M3.4 8h9.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        opacity="0.55"
      />
    </svg>
  );
}