"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icons";
import { ToastRegion } from "@/components/ui/toast";
import {
  WorkspaceTopBar,
} from "@/components/ui/workspace-top-bar";
import { SITES_COPY } from "@/lib/sites/copy";

function workspaceBack(pathname: string): { label: string } | undefined {
  if (pathname === "/sites/new" || pathname.startsWith("/sites/templates/")) {
    return { label: "← Sites" };
  }
  if (pathname === "/account") {
    return { label: "← Sites" };
  }
  if (pathname === "/sites/deleted") {
    return { label: "← Sites" };
  }
  return undefined;
}

/**
 * Account-level shell (v4): no sidebar. A flat 64px top bar with the studiolo
 * mark and profile pill; content is centred on white below.
 */
export function HomeShell({
  initials,
  name,
  children,
}: {
  trialText?: string;
  initials: string;
  name: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const back = workspaceBack(pathname);
  const onSites =
    pathname === "/sites" || pathname.startsWith("/sites?");
  const onDeleted = pathname === "/sites/deleted";

  return (
    <div className="flex min-h-dvh flex-col bg-[#F7F7F8]">
      <WorkspaceTopBar initials={initials} name={name} back={back} />

      {onDeleted ? (
        <div className="flex items-center border-b border-black/[0.06] px-4 py-2 sm:hidden">
          <Link
            href="/sites"
            className="inline-flex items-center gap-0.5 text-sm leading-5 text-ink"
          >
            <Icon name="chevron-left" size={18} aria-hidden />
            {SITES_COPY.back}
          </Link>
        </div>
      ) : null}

      <ToastRegion id="home" offset={64} className="flex min-w-0 flex-1">
        <main className="mx-auto w-full min-w-0 flex-1">{children}</main>
      </ToastRegion>
    </div>
  );
}