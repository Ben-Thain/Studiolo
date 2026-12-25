import Link from "next/link";
import { cn } from "@/lib/utils";

export type BreadcrumbSegment = { label: string; href?: string };

export function TopBreadcrumb({
  segments,
  className,
}: {
  segments: BreadcrumbSegment[];
  className?: string;
}) {
  if (segments.length === 0) return null;
  return (
    <nav
      aria-label="Breadcrumb"
      className={cn("flex min-w-0 items-center gap-2 text-[13.5px]", className)}
    >
      {segments.map((seg, i) => {
        const last = i === segments.length - 1;
        return (
          <span
            key={`${seg.label}-${i}`}
            className="flex min-w-0 items-center gap-2"
          >
            {i > 0 ? (
              <span className="text-[#D4D4D4]" aria-hidden>
                /
              </span>
            ) : null}
            {last || !seg.href ? (
              <span
                className={cn(
                  "truncate font-medium text-ink",
                  !last && "font-normal text-[#737373]",
                )}
                aria-current={last ? "page" : undefined}
              >
                {seg.label}
              </span>
            ) : (
              <Link
                href={seg.href}
                className="truncate font-normal text-[#737373] hover:text-ink"
              >
                {seg.label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
