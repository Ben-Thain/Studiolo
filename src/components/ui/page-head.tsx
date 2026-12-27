import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PageHeadIos } from "./page-head-ios";

const titleClass = (size: "desktop" | "mobile" | "responsive") =>
  cn(
    "tracking-[-0.015em] text-ink",
    size === "mobile" && "text-[32px] leading-10 font-medium",
    size === "desktop" && "text-[28px] leading-9 font-semibold tracking-[-0.03em]",
    size === "responsive" &&
      "text-[32px] leading-10 font-semibold tracking-[-0.03em] min-[900px]:mt-0 min-[900px]:text-[28px] min-[900px]:leading-9",
  );

const leadClass = (responsive: boolean) =>
  cn(
    "mt-1 text-[13.5px] leading-5 text-[#666666]",
    responsive && "hidden min-[900px]:block",
  );

const actionWrapClass = "shrink-0 self-start -mt-0.5";

export function PageHead({
  title,
  lead,
  action,
  size = "desktop",
  className,
  /** Collapsing iOS large title on viewports below 900px. */
  iosLargeTitle = false,
  iosCompactTop,
}: {
  title: ReactNode;
  lead?: ReactNode;
  action?: ReactNode;
  size?: "desktop" | "mobile" | "responsive";
  className?: string;
  iosLargeTitle?: boolean;
  iosCompactTop?: string;
}) {
  const responsive = size === "responsive";

  if (iosLargeTitle && responsive) {
    return (
      <>
        <PageHeadIos
          title={title}
          action={action}
          className={className}
          compactTop={iosCompactTop}
        />
        <div
          className={cn(
            "mb-6 hidden min-[900px]:mb-8 min-[900px]:grid min-[900px]:grid-cols-[1fr_auto] min-[900px]:gap-x-4 min-[900px]:gap-y-1",
            className,
          )}
        >
          <div className="flex min-w-0 items-start justify-between gap-3 min-[900px]:contents">
            <h1
              className={cn(
                titleClass("responsive"),
                "min-w-0 min-[900px]:col-start-1 min-[900px]:row-start-1",
              )}
            >
              {title}
            </h1>
            {action ? (
              <div
                className={cn(
                  actionWrapClass,
                  "shrink-0 min-[900px]:col-start-2 min-[900px]:row-start-1 min-[900px]:w-auto min-[900px]:justify-self-end",
                )}
              >
                {action}
              </div>
            ) : null}
          </div>
          {lead ? (
            <p
              className={cn(
                leadClass(true),
                "min-[900px]:col-span-2 min-[900px]:col-start-1",
              )}
            >
              {lead}
            </p>
          ) : null}
        </div>
      </>
    );
  }

  if (responsive) {
    return (
      <div
        className={cn(
          "mb-6 flex flex-col gap-4 min-[900px]:mb-8 min-[900px]:grid min-[900px]:grid-cols-[1fr_auto] min-[900px]:gap-x-4 min-[900px]:gap-y-1",
          className,
        )}
      >
        <div className="flex min-w-0 items-start justify-between gap-3 min-[900px]:contents">
          <h1
            className={cn(
              titleClass("responsive"),
              "min-w-0 min-[900px]:col-start-1 min-[900px]:row-start-1",
            )}
          >
            {title}
          </h1>
          {action ? (
            <div
              className={cn(
                actionWrapClass,
                "shrink-0 min-[900px]:col-start-2 min-[900px]:row-start-1 min-[900px]:w-auto min-[900px]:justify-self-end",
              )}
            >
              {action}
            </div>
          ) : null}
        </div>
        {lead ? (
          <p
            className={cn(
              leadClass(true),
              "min-[900px]:col-span-2 min-[900px]:col-start-1",
            )}
          >
            {lead}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn("mb-8 flex items-start justify-between gap-4", className)}
    >
      <div className="min-w-0">
        <h1 className={titleClass(size)}>{title}</h1>
        {lead ? <p className={leadClass(false)}>{lead}</p> : null}
      </div>
      {action ? <div className={actionWrapClass}>{action}</div> : null}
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