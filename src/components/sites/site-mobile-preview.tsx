"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { CanvasPreview } from "@/components/sites/canvas-preview";
import type { CanvasSection } from "@/lib/sites/data";
import type { SitePage } from "@/lib/sites/data";
import { SITES_COPY } from "@/lib/sites/copy";
import { cn } from "@/lib/utils";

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

export function SiteMobilePreview({
  siteId,
  siteName,
  pages,
  homePageId,
  initialSections,
  initialPageId,
  navTitles,
  assetUrls,
}: {
  siteId: string;
  siteName: string;
  pages: SitePage[];
  homePageId: string;
  initialSections: CanvasSection[];
  initialPageId: string;
  navTitles: string[];
  assetUrls: Record<string, string>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryPageId = searchParams.get("page");
  const activePageId = useMemo(() => {
    if (queryPageId && pages.some((p) => p.id === queryPageId)) {
      return queryPageId;
    }
    if (pages.some((p) => p.id === initialPageId)) return initialPageId;
    return homePageId;
  }, [queryPageId, pages, initialPageId, homePageId]);

  const sortedPages = useMemo(() => {
    return [...pages].sort((a, b) => {
      if (a.isHome !== b.isHome) return a.isHome ? -1 : 1;
      return a.title.localeCompare(b.title);
    });
  }, [pages]);
  const page = pages.find((p) => p.id === activePageId);
  const showPagePills = sortedPages.length > 1;

  const selectPage = (pageId: string) => {
    const next =
      pageId === homePageId
        ? `/sites/${siteId}`
        : `/sites/${siteId}?page=${pageId}`;
    router.replace(next, { scroll: false });
  };

  const resolveAsset = (assetId: string | null) =>
    assetId ? assetUrls[assetId] : undefined;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#FFFFFF] min-[900px]:hidden">
      <div className="flex shrink-0 items-center justify-center gap-2 border-b border-black/[0.06] bg-[#FFFFFF] px-4 py-2.5 text-[13px] leading-[18px] text-[#6E6E73]">
        <MonitorIcon className="shrink-0 text-[#6E6E73]" />
        <span>{SITES_COPY.companion.editOnDesktop}</span>
      </div>
      {showPagePills ? (
        <div className="shrink-0 overflow-x-auto border-b border-black/[0.06] px-4 py-2">
          <div
            className="flex w-max gap-1"
            role="tablist"
            aria-label="Pages"
          >
            {sortedPages.map((item) => {
              const selected = item.id === activePageId;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => selectPage(item.id)}
                  className={cn(
                    "shrink-0 rounded-full px-3 py-1.5 text-[13px] leading-[18px] font-medium transition-colors",
                    selected
                      ? "bg-[#111111] text-white"
                      : "bg-[#F3F3F5] text-[#6E6E73]",
                  )}
                >
                  {item.title}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden bg-[#F7F7F8] px-3 py-4">
        <div className="mx-auto w-full max-w-[393px] overflow-hidden rounded-[12px] border border-black/[0.08] bg-[#FFFFFF]">
          <CanvasPreview
            key={activePageId}
            sections={initialSections}
            navTitles={navTitles}
            label={page?.title ?? siteName}
            breakpoint="mobile"
            framed={false}
            resolveAsset={resolveAsset}
            navPages={pages
              .filter((item) => item.inNav)
              .map((item) => ({ id: item.id, title: item.title }))}
            onPageLink={(id) => selectPage(id)}
          />
        </div>
      </div>
    </div>
  );
}