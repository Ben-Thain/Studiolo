import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Monochrome loading chrome matching the #F7F7F8 canvas + elevated surfaces. */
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
        "mx-auto w-full max-w-[880px] px-6 py-8 min-[768px]:px-8 min-[1024px]:px-12 min-[1024px]:py-10",
        className,
      )}
    >
      <div className="animate-surface-in rounded-[20px] border border-black/[0.06] bg-[#FFFFFF] p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_-16px_rgba(0,0,0,0.08)] min-[1024px]:p-8">
        {children}
      </div>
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