"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import type { EditorPage } from "@/editor/types";
import { SITES_COPY } from "@/lib/sites/copy";

function MonitorIcon({ className }: { className?: string }) {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden
      className={className}
    >
      <rect
        x="1.5"
        y="2.5"
        width="13"
        height="9"
        rx="1"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      <path d="M5.5 14h5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      <path d="M8 11.5V14" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

export function MobilePagesCompanion({
  siteId,
  pages,
}: {
  siteId: string;
  pages: EditorPage[];
}) {
  return (
    <div className="min-[900px]:hidden">
      <DesktopPagesNote />
      <ul>
        {pages.map((page) => (
          <li key={page.id} className="border-b border-black/[0.08]">
            <Link
              href={
                page.isHome
                  ? `/sites/${siteId}`
                  : `/sites/${siteId}?page=${page.id}`
              }
              className="flex min-h-[56px] items-center justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <PageRowTitle title={page.title} isHome={page.isHome} />
                <p className="mt-0.5 truncate text-[13px] leading-[18px] text-[#6E6E73]">
                  {page.inNav ? "In menu" : "Not in menu"}
                </p>
              </div>
              <Icon name="chevron-right" size={18} className="shrink-0 text-[#C7C7CC]" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DesktopPagesNote() {
  return (
    <div className="flex items-center justify-center gap-2 border-b border-black/[0.06] bg-[#FFFFFF] px-4 py-2.5 text-[13px] leading-[18px] text-[#6E6E73]">
      <MonitorIcon className="shrink-0" />
      <span>{SITES_COPY.companion.editPagesOnDesktop}</span>
    </div>
  );
}

function PageRowTitle({
  title,
  isHome,
}: {
  title: string;
  isHome: boolean;
}) {
  return (
    <p className="truncate text-[15px] font-medium leading-5 text-ink">
      {title}
      {isHome ? (
        <span className="ml-1.5 text-[13px] font-normal text-[#6E6E73]">
          Home
        </span>
      ) : null}
    </p>
  );
}