"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type MouseEvent } from "react";
import { mobileListStagger } from "@/components/ui/mobile-ios-large-title";
import { Icon } from "@/components/ui/icons";
import { StatusDot } from "@/components/ui/top-bar";
import { HOME_COPY } from "@/lib/home/copy";
import { cn } from "@/lib/utils";
import type { SiteListItem } from "@/lib/home/data";
import { SiteRowMenu } from "./site-row-menu";

const HIGHLIGHT_MS = 4000;

export function SitesList({
  sites,
  highlightId,
}: {
  sites: SiteListItem[];
  highlightId?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [faded, setFaded] = useState<string | null>(null);
  const highlighted =
    highlightId &&
    highlightId !== faded &&
    sites.some((site) => site.id === highlightId)
      ? highlightId
      : null;
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!highlighted) return;
    document.getElementById(`site-row-${highlighted}`)?.focus();
    const timer = window.setTimeout(() => {
      setFaded(highlighted);
      router.replace(pathname, { scroll: false });
    }, HIGHLIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [highlighted, router, pathname]);

  return (
    <ul className="flex flex-col">
      {sites.map((site, index) => (
        <motion.li
          key={site.id}
          className="border-b border-[#EBEBEF] last:border-b-0"
          {...mobileListStagger(index, reduce, { listKey: "home-sites" })}
        >
          <SiteRow site={site} highlight={site.id === highlighted} />
        </motion.li>
      ))}
    </ul>
  );
}

function siteRowHref(siteId: string): string {
  return `/sites/${siteId}`;
}

function onSiteRowClick(event: MouseEvent<HTMLAnchorElement>, siteId: string) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(min-width: 900px)").matches) return;
  event.preventDefault();
  event.currentTarget.blur();
  window.location.assign(`/sites/${siteId}/clients`);
}

function SiteRow({
  site,
  highlight,
}: {
  site: SiteListItem;
  highlight: boolean;
}) {
  const statusLabel = site.status === "live" ? HOME_COPY.live : HOME_COPY.draft;

  return (
    <div
      className={cn(
        "pressable group relative flex items-center gap-4 py-4 transition-colors duration-150 motion-reduce:transition-none touch-manipulation [-webkit-tap-highlight-color:transparent] active:bg-[#F5F5F7]",
        highlight && "bg-[#F2F2F5]",
      )}
    >
      <Link
        id={`site-row-${site.id}`}
        href={siteRowHref(site.id)}
        prefetch
        onClick={(event) => onSiteRowClick(event, site.id)}
        className="absolute inset-0 outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink/40"
      >
        <span className="sr-only">
          {site.name}, {statusLabel}, {site.address}
        </span>
      </Link>

      <div className="relative z-[1] pointer-events-none h-14 w-[88px] shrink-0 overflow-hidden rounded-[10px] bg-[#F2F2F5] min-[900px]:h-16 min-[900px]:w-28">
        <img
          src={site.thumbnailSrc}
          alt=""
          className="size-full object-cover object-top"
          width={112}
          height={64}
        />
      </div>

      <div className="relative z-[1] min-w-0 flex-1 pointer-events-none">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[17px] leading-6 font-medium text-ink min-[900px]:text-[15px] min-[900px]:leading-5">
            {site.name}
          </span>
          {site.passwordOn ? (
            <Icon name="lock" size={12} className="shrink-0 text-ink-3" />
          ) : null}
        </div>
        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[13px] leading-[18px] text-ink-3">
          <StatusDot status={site.status} />
          <span className="text-ink-2">{statusLabel}</span>
          <span className="hidden min-w-0 truncate min-[900px]:inline">
            {site.address}
          </span>
        </div>
      </div>

      {site.unreadCount > 0 ? (
        <span className="relative z-[1] pointer-events-none shrink-0 rounded-full bg-[#F2F2F5] px-2.5 py-1 text-[12px] leading-4 text-ink-2 tabular">
          {site.unreadCount} unread
        </span>
      ) : null}

      <span className="relative z-[2] hidden pointer-events-auto opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 min-[900px]:inline-flex">
        <SiteRowMenu
          siteId={site.id}
          name={site.name}
          live={site.status === "live"}
          url={site.url}
          hasDomain={site.hasDomain}
        />
      </span>
    </div>
  );
}
