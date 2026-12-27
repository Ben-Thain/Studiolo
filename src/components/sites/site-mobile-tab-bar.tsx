"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { SITES_COPY } from "@/lib/sites/copy";

export type SiteMobileTabId = "clients" | "preview" | "stats" | "settings";

const TABS: { id: SiteMobileTabId; label: string; icon: IconName }[] = [
  { id: "clients", label: SITES_COPY.nav.clients, icon: "mail" },
  { id: "preview", label: SITES_COPY.nav.preview, icon: "eye" },
  { id: "stats", label: SITES_COPY.nav.stats, icon: "chart" },
  { id: "settings", label: SITES_COPY.nav.settings, icon: "gear" },
];

export function SiteMobileTabBar({
  siteId,
  active,
  unreadEnquiries,
  className,
}: {
  siteId: string;
  active: SiteMobileTabId;
  unreadEnquiries: number;
  className?: string;
}) {
  const pathname = usePathname();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    if (pendingHref && pathname === pendingHref) {
      setPendingHref(null);
    }
  }, [pathname, pendingHref]);

  const hrefOf = (id: SiteMobileTabId) => {
    if (id === "preview") return `/sites/${siteId}`;
    if (id === "clients") return `/sites/${siteId}/clients`;
    return `/sites/${siteId}/${id}`;
  };

  return (
    <nav
      aria-label="Site"
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(10px,env(safe-area-inset-bottom))] min-[900px]:hidden",
        className,
      )}
    >
      <div className="pointer-events-auto flex w-full max-w-md items-stretch rounded-full border border-black/[0.06] bg-white/90 p-1 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_-16px_rgba(0,0,0,0.08)] backdrop-blur-xl supports-[backdrop-filter]:bg-white/85">
        {TABS.map((tab) => {
          const href = hrefOf(tab.id);
          const isCurrent =
            active === tab.id ||
            (pendingHref !== null && pendingHref === href);

          return (
            <Link
              key={tab.id}
              href={href}
              prefetch
              onClick={() => setPendingHref(href)}
              aria-current={active === tab.id ? "page" : undefined}
              className={cn(
                "pressable relative flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-full px-1 pt-0.5 text-[11px] leading-[14px] transition-colors duration-150",
                isCurrent
                  ? "bg-black/[0.06] text-[#0A0A0A]"
                  : "text-[#6E6E73] hover:bg-black/[0.04]",
              )}
            >
              <span className="relative inline-flex">
                <Icon
                  name={tab.icon}
                  size={22}
                  className={cn(
                    "shrink-0",
                    isCurrent ? "text-[#0A0A0A]" : "text-[#6E6E73]",
                  )}
                />
                {tab.id === "clients" && unreadEnquiries > 0 ? (
                  <span
                    className="absolute -top-0.5 -right-1 size-1.5 rounded-full bg-[#111111]"
                    aria-label={`${unreadEnquiries} unread`}
                  />
                ) : null}
              </span>
              <span className="max-w-full truncate">{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}