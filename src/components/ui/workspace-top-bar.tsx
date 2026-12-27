"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { BrandMark } from "@/components/brand/brand-mark";
import { Icon } from "@/components/ui/icons";
import { useHomeShellScrollFrost } from "@/components/ui/mobile-ios-large-title";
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
        "pressable inline-flex size-9 items-center justify-center rounded-full bg-ink text-[12px] leading-4 font-medium text-white touch-manipulation [-webkit-tap-highlight-color:transparent]",
        active && "ring-2 ring-ink/10 ring-offset-2 ring-offset-bg",
      )}
      aria-current={active ? "page" : undefined}
      aria-label={name}
      title={name}
    >
      {initials}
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
  const onSites = pathname === "/sites";
  const [frosted, setFrosted] = useState(false);
  useHomeShellScrollFrost((value) => {
    if (onSites) return;
    setFrosted(value);
  });

  return (
    <header
      className={cn(
        "sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 px-6 transition-[background-color,box-shadow,border-color] duration-200 motion-reduce:transition-none min-[900px]:border-b-0",
        onSites || !frosted
          ? "bg-white"
          : "bloub-frost border-b border-[#EBEBEF] min-[900px]:bg-white",
      )}
      style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        {onSites ? (
          <div className="min-[900px]:hidden">
            <ProfilePill
              initials={initials}
              name={name}
              active={onAccount}
            />
          </div>
        ) : null}
        <Link
          href="/sites"
          className={cn(
            "pressable inline-flex shrink-0 items-center rounded-control touch-manipulation",
            onSites && "hidden min-[900px]:inline-flex",
          )}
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
        {onSites ? (
          <>
            <Link
              href="/sites?new=1"
              className="pressable inline-flex size-11 items-center justify-center rounded-full border border-[#EBEBEF] bg-white text-ink touch-manipulation [-webkit-tap-highlight-color:transparent] min-[900px]:hidden"
              aria-label="New site"
            >
              <Icon name="plus" size={18} />
            </Link>
            <Link
              href="/sites/new"
              className="pressable hidden size-9 items-center justify-center rounded-full border border-[#EBEBEF] bg-white text-ink min-[900px]:inline-flex"
              aria-label="New site"
            >
              <Icon name="plus" size={16} />
            </Link>
          </>
        ) : null}
        <div className={cn(onSites && "hidden min-[900px]:block")}>
          <ProfilePill
            initials={initials}
            name={name}
            active={onAccount}
          />
        </div>
      </div>
    </header>
  );
}