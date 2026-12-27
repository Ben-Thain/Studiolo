import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Centred 880px content column (prompt 12b). */
export function PageColumn({
  children,
  className,
  surface = false,
}: {
  children: ReactNode;
  className?: string;
  /** White elevated card on the neutral canvas. */
  surface?: boolean;
}) {
  return (
    <div
      className={cn(
        "animate-surface-in mx-auto w-full max-w-[880px] px-6 py-8 min-[768px]:px-8 min-[1024px]:px-12 min-[1024px]:py-10",
        className,
      )}
    >
      {surface ? (
        <div className="app-surface rounded-[20px] p-6 min-[1024px]:p-8">
          {children}
        </div>
      ) : (
        children
      )}
    </div>
  );
}
