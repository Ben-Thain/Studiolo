import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Centred 880px content column (prompt 12b). */
export function PageColumn({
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
      {children}
    </div>
  );
}
