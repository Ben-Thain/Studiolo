"use client";

import Link from "next/link";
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
  const hrefOf = (id: SiteMobileTabId) => {
    if (id === "preview") return `/sites/${siteId}`;
    if (id === "clients") return `/sites/${siteId}/clients`;
    return `/sites/${siteId}/${id}`;
  };

  return (
    <nav
      aria-label="Site"
      className={cn(
        "fixed inset-x-0 bottom-0 z-30 flex min-h-[calc(56px+env(safe-area-inset-bottom))] items-stretch border-t border-black/[0.06] bg-[#FFFFFF] pb-[env(safe-area-inset-bottom)] min-[900px]:hidden",
        className,
      )}
    >
      {TABS.map((tab) => {
        const href = hrefOf(tab.id);
        const isCurrent = active === tab.id;

        return (
          <Link
            key={tab.id}
            href={href}
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              "relative flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 pt-1 text-[11px] leading-[14px]",
              isCurrent ? "text-[#0A0A0A]" : "text-[#6E6E73]",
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
    </nav>
  );
}