import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Monochrome loading chrome matching the pure-white canvas. */
export function RouteLoadingShell({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[880px] bg-white px-6 py-8 min-[900px]:px-10 min-[900px]:py-12",
        className,
      )}
    >
      <div className="animate-surface-in bg-white">{children}</div>
    </div>
  );
}

export function SkeletonBlock({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-[14px] bg-[#F2F2F4] motion-reduce:animate-none",
        className,
      )}
    />
  );
}