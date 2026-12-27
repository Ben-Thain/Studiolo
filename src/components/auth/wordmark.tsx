import Link from "next/link";
import { BrandMark } from "@/components/brand/brand-mark";
import { cn } from "@/lib/utils";

/** The `Studiolo` wordmark: 16px 500, links home. */
export function Wordmark({
  className,
  href = "/",
}: {
  className?: string;
  href?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        // 44px tall hit area; the bar centres it, so the glyphs do not move.
        "inline-flex min-h-11 items-center rounded-control text-base leading-6 font-medium tracking-[-0.02em] text-ink",
        className,
      )}
    >
      <BrandMark size={18} />
    </Link>
  );
}

/**
 * The wordmark bar shared by sign-up, log-in, the auth states and the app 404.
 * 56px below 900px; 64px on desktop, matching the 03 refs (wordmark glyphs at
 * y 25–37, like the landing bar). 48px side margin on desktop, 24px below
 * 900px. No hairline.
 */
export function WordmarkBar() {
  return (
    <header className="flex h-16 items-center border-b border-black/[0.06] px-6 min-[900px]:px-12">
      <Wordmark href="/login" />
    </header>
  );
}
