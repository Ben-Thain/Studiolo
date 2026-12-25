import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHead({
  title,
  lead,
  action,
  size = "desktop",
  className,
}: {
  title: string;
  lead?: string;
  action?: ReactNode;
  size?: "desktop" | "mobile" | "responsive";
  className?: string;
}) {
  const responsive = size === "responsive";
  return (
    <div
      className={cn(
        "mb-8 flex items-end justify-between gap-4",
        responsive ? "mb-4 min-[900px]:mb-8" : "",
        className,
      )}
    >
      <div className="min-w-0">
        <h1
          className={cn(
            "font-semibold tracking-[-0.015em] text-ink",
            size === "mobile" && "text-[32px] leading-10",
            size === "desktop" && "text-2xl leading-8",
            responsive &&
              "mt-2 text-[32px] leading-10 min-[900px]:mt-0 min-[900px]:text-2xl min-[900px]:leading-8",
          )}
        >
          {title}
        </h1>
        {lead ? (
          <p
            className={cn(
              "mt-1 text-[13.5px] leading-5 text-[#666666]",
              responsive && "hidden min-[900px]:block",
            )}
          >
            {lead}
          </p>
        ) : null}
      </div>
      {action ? (
        <div
          className={cn("shrink-0", responsive && "hidden min-[900px]:block")}
        >
          {action}
        </div>
      ) : null}
    </div>
  );
}

/** Quiet label beside Save when dirty (12b). */
export function SaveDirtyNote({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="mr-3 text-[13px] leading-5 font-normal text-ink-3">
      Unsaved changes
    </span>
  );
}
