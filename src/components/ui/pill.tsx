import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export function Pill({
  children,
  className,
  icon,
  tone = "default",
}: {
  children: ReactNode;
  className?: string;
  icon?: IconName;
  tone?: "default" | "error";
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-control border px-2 text-xs leading-4 font-medium",
        tone === "error" ? "border-error text-error" : "border-line text-ink-2",
        className,
      )}
    >
      {icon ? <Icon name={icon} size={14} /> : null}
      {children}
    </span>
  );
}
