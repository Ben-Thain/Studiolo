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
        "animate-surface-in mx-auto w-full max-w-[880px] px-6 py-8 min-[900px]:px-10 min-[900px]:py-12 max-[899px]:px-6",
        className,
      )}
    >
      {surface ? <div className="bg-white">{children}</div> : children}
    </div>
  );
}
