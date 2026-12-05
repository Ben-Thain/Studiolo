"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Menu } from "@/components/ui/menu";
import {
  PublishControl,
  type PublishSiteProps,
} from "@/components/sites/publish-control";
import { CanvasPreview } from "@/components/sites/canvas-preview";
import type { CanvasSection } from "@/lib/sites/data";
import type { SitePage } from "@/lib/sites/data";
import { PUBLISH_COPY } from "@/lib/sites/copy";
import { DESIGN_WIDTH } from "@/lib/editor/stage-coords";

export function DraftPreview({
  site,
  pages,
  pageId,
  initialLayout,
  sections,
  navTitles,
  desktopSeen,
  mobileSeen,
  assetUrls,
}: {
  site: PublishSiteProps;
  pages: SitePage[];
  pageId: string;
  initialLayout: "desktop" | "mobile";
  sections: CanvasSection[];
  navTitles: string[];
  desktopSeen: boolean;
  mobileSeen: boolean;
  assetUrls: Record<string, string>;
}) {
  const router = useRouter();
  const [layout, setLayout] = useState(initialLayout);
  const page = pages.find((item) => item.id === pageId);
  const showBanner = layout === "desktop" ? !mobileSeen : !desktopSeen;
  const bannerLabel =
    layout === "desktop"
      ? PUBLISH_COPY.mobileNotChecked
      : PUBLISH_COPY.desktopNotChecked;
  const otherLayout = layout === "desktop" ? "mobile" : "desktop";
  const resolveAsset = (assetId: string | null) =>
    assetId ? assetUrls[assetId] : undefined;

  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4 min-[900px]:px-6">
        <Button
          variant="ghost"
          size="sm"
          href={`/sites/${site.id}/editor/${pageId}?layout=${layout}`}
        >
          {PUBLISH_COPY.backToEditor}
        </Button>
        <div className="h-6 w-px bg-line" aria-hidden />
        <Segmented
          label="Layout"
          value={layout}
          onChange={(value) => setLayout(value as "desktop" | "mobile")}
          options={[
            { value: "desktop", label: "Desktop" },
            { value: "mobile", label: "Mobile" },
          ]}
        />
        <Menu
          trigger={
            <Button variant="secondary" size="sm" chevron>
              {page?.title ?? "Page"}
            </Button>
          }
          items={pages.map((item) => ({
            id: item.id,
            label: item.title,
            onSelect: () =>
              router.push(
                `/sites/${site.id}/preview/${item.id}?layout=${layout}`,
              ),
          }))}
        />
        <div className="ml-auto">
          <PublishControl site={site} size="sm" placement="popover" />
        </div>
      </header>
      {showBanner ? (
        <div className="flex items-center justify-between gap-4 border-b border-line bg-surface-2 px-4 py-3 text-sm leading-5 text-ink-2 min-[900px]:px-6">
          <span>
            {bannerLabel}. {PUBLISH_COPY.layoutReminder}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setLayout(otherLayout)}
          >
            {PUBLISH_COPY.viewLayout}
          </Button>
        </div>
      ) : null}
      <div className="flex flex-1 justify-center bg-surface-2 px-4 py-6">
        <div
          className="w-full rounded-dialog border border-line bg-bg"
          style={{
            maxWidth: layout === "desktop" ? DESIGN_WIDTH : 393,
          }}
        >
          <CanvasPreview
            sections={sections}
            navTitles={navTitles}
            label={page?.title ?? site.name}
            breakpoint={layout}
            framed={false}
            resolveAsset={resolveAsset}
            navPages={pages
              .filter((item) => item.inNav)
              .map((item) => ({ id: item.id, title: item.title }))}
            onPageLink={(id) =>
              router.push(`/sites/${site.id}/preview/${id}?layout=${layout}`)
            }
          />
        </div>
      </div>
    </div>
  );
}
