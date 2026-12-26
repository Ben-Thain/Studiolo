"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand/brand-mark";
import { cn } from "@/lib/utils";

export function ProfilePill({
  initials,
  name,
  href = "/account",
  active = false,
}: {
  initials: string;
  name: string;
  href?: string;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex max-w-[min(100%,220px)] items-center gap-2 rounded-full bg-[#F3F3F5] py-1 pr-3 pl-1 text-[13px] leading-5 font-medium text-ink transition-colors hover:bg-[#EAEAEF]",
        active && "ring-2 ring-ink/10 ring-offset-2 ring-offset-bg",
      )}
      aria-current={active ? "page" : undefined}
    >
      <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs leading-4 font-medium text-bg">
        {initials}
      </span>
      <span className="truncate">{name}</span>
    </Link>
  );
}

/**
 * Full-width workspace chrome for Sites home, New site, and Account (v4).
 * No left sidebar — centred content below a flat 64px bar.
 */
export function WorkspaceTopBar({
  initials,
  name,
  back,
  trailing,
}: {
  initials: string;
  name: string;
  /** e.g. New site / Account — links to /sites */
  back?: { label: string; href?: string };
  trailing?: ReactNode;
}) {
  const pathname = usePathname();
  const onAccount = pathname === "/account" || pathname.startsWith("/account/");

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-black/[0.06] bg-bg px-4 min-[390px]:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <Link
          href="/sites"
          className="inline-flex shrink-0 items-center rounded-control"
        >
          <BrandMark size={17} />
          <span className="sr-only">Studiolo, Sites</span>
        </Link>
        {back ? (
          <Link
            href={back.href ?? "/sites"}
            className="hidden text-[13px] leading-5 text-ink-2 hover:text-ink sm:inline-flex"
          >
            {back.label}
          </Link>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {trailing}
        <ProfilePill
          initials={initials}
          name={name}
          active={onAccount}
        />
      </div>
    </header>
  );
}