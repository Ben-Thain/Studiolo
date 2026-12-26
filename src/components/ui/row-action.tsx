import Link from "next/link";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

const rowActionClass = cn(
  "row-action inline-flex h-8 items-center justify-center rounded-md px-2 text-[13px] whitespace-nowrap",
  "hover:bg-[#F4F4F4] active:bg-[#F4F4F4] focus-visible:bg-[#F4F4F4]",
);

/** Borderless list row action (prompt 12b). */
export function RowAction({
  children,
  className,
  variant = "primary",
  ...props
}: ComponentPropsWithoutRef<"button"> & {
  variant?: "primary" | "secondary";
}) {
  return (
    <button
      type="button"
      className={cn(
        rowActionClass,
        variant === "primary" && "font-medium text-ink",
        variant === "secondary" && "font-normal text-[#555555]",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function RowActionLink({
  href,
  children,
  className,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  className?: string;
  variant?: "primary" | "secondary";
}) {
  return (
    <Link
      href={href}
      className={cn(
        rowActionClass,
        variant === "primary" && "font-medium text-ink",
        variant === "secondary" && "font-normal text-[#555555]",
        className,
      )}
    >
      {children}
    </Link>
  );
}
