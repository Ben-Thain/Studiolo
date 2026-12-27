"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type MouseEvent } from "react";
import { Icon } from "@/components/ui/icons";
import { StatusDot } from "@/components/ui/top-bar";
import { HOME_COPY } from "@/lib/home/copy";
import { cn } from "@/lib/utils";
import type { SiteListItem } from "@/lib/home/data";
import { RowActionLink } from "@/components/ui/row-action";
import { SiteRowMenu } from "./site-row-menu";

function roomActivityLine(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const sameYear = date.getUTCFullYear() === now.getUTCFullYear();
  const when = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  });
  return `Client room opened · ${when}`;
}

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
    <ul className="flex flex-col gap-2">
      {sites.map((site) => (
        <li key={site.id}>
          <SiteRow site={site} highlight={site.id === highlighted} />
        </li>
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
        "pressable group relative flex items-center gap-4 rounded-[16px] border border-transparent bg-[#FFFFFF] px-2 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03),0_8px_24px_-16px_rgba(0,0,0,0.08)] transition-[transform,background-color,box-shadow] duration-150 motion-reduce:transition-none hover:bg-[#FFFFFF] hover:shadow-[0_1px_2px_rgba(0,0,0,0.04),0_12px_28px_-14px_rgba(0,0,0,0.1)] focus-within:border-black/[0.06]",
        highlight && "border-black/[0.08]",
      )}
    >
      <Link
        id={`site-row-${site.id}`}
        href={siteRowHref(site.id)}
        prefetch
        onClick={(event) => onSiteRowClick(event, site.id)}
        className="absolute inset-0 rounded-[16px] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink/40"
      >
        <span className="sr-only">
          {site.name}, {statusLabel}, {site.address}
        </span>
      </Link>

      <div className="relative z-[1] pointer-events-none h-20 w-32 shrink-0 overflow-hidden rounded-xl bg-[#F3F3F5]">
        <img
          src={site.thumbnailSrc}
          alt=""
          className="size-full object-cover object-top"
          width={128}
          height={80}
        />
      </div>

      <div className="relative z-[1] min-w-0 flex-1 pointer-events-none">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[15px] leading-5 font-medium text-ink">
            {site.name}
          </span>
          {site.passwordOn ? (
            <Icon name="lock" size={12} className="shrink-0 text-ink-3" />
          ) : null}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] leading-[18px] text-ink-3">
          <span className="inline-flex items-center gap-1.5 text-ink-2">
            <StatusDot status={site.status} />
            {statusLabel}
          </span>
          <span className="text-ink-3" aria-hidden>
            ·
          </span>
          <span className="min-w-0 truncate">{site.address}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] leading-[18px] text-ink-3">
          {site.unreadCount > 0 ? (
            <span className="tabular-nums">
              {site.unreadCount} unread
            </span>
          ) : null}
          {site.clientRoomActivity ? (
            <span className="inline-flex items-center gap-1.5">
              {site.unreadCount > 0 ? (
                <span aria-hidden>·</span>
              ) : null}
              <span
                className="inline-block size-1.5 shrink-0 rounded-full bg-[#111111]"
                aria-hidden
              />
              {roomActivityLine(site.clientRoomActivity)}
            </span>
          ) : null}
        </div>
      </div>

      <div className="relative z-[2] flex shrink-0 items-center gap-0.5">
        <RowActionLink
          href={`/sites/${site.id}/clients`}
          variant="secondary"
          className="pointer-events-auto invisible max-md:hidden group-hover:visible group-focus-within:visible"
        >
          Clients
        </RowActionLink>
        <RowActionLink
          href={`/sites/${site.id}/settings`}
          variant="secondary"
          className="pointer-events-auto invisible max-md:hidden group-hover:visible group-focus-within:visible"
        >
          Settings
        </RowActionLink>
        <span className="pointer-events-auto">
          <SiteRowMenu
            siteId={site.id}
            name={site.name}
            live={site.status === "live"}
            url={site.url}
            hasDomain={site.hasDomain}
          />
        </span>
      </div>
    </div>
  );
}