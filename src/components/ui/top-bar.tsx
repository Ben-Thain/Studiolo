import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";

export function TopBar({
  left,
  right,
}: {
  left: ReactNode;
  right?: ReactNode;
}) {
  return (
    <header className="relative z-20 flex h-[52px] min-h-[52px] items-center gap-2 border-b border-black/[0.06] bg-[#FFFFFF] px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2">{left}</div>
      {right ? <div className="flex items-center gap-2">{right}</div> : null}
    </header>
  );
}

export function StatusDot({ status }: { status: "live" | "draft" }) {
  return (
    <span
      className={cn(
        "inline-block size-1.5 shrink-0 rounded-full",
        status === "live" ? "bg-[#111111]" : "bg-[#C7C7CC]",
      )}
      aria-hidden="true"
    />
  );
}

export function ActivityDot() {
  return (
    <span
      className="inline-block size-1.5 shrink-0 rounded-full bg-[#0A84FF]"
      aria-hidden="true"
    />
  );
}

export function SiteStatus({
  name,
  status,
  locked = false,
}: {
  name: string;
  status: "live" | "draft";
  locked?: boolean;
}) {
  const label = status === "live" ? "Live" : "Draft";
  return (
    <span className="flex min-w-0 items-center">
      <span className="truncate text-sm leading-5 font-medium text-ink">
        {name}
      </span>
      <span className="ml-2">
        <StatusDot status={status} />
      </span>
      <span className="ml-1.5 text-xs leading-4 font-normal text-ink-3">
        {label}
      </span>
      {locked ? (
        <span className="ml-1.5 inline-flex text-ink-3">
          <Icon name="lock" size={12} />
          <span className="sr-only">Password on</span>
        </span>
      ) : null}
    </span>
  );
}
