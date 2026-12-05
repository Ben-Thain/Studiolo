"use client";

import { CanvasPreview } from "@/components/sites/canvas-preview";
import { StudioloCredit } from "@/components/ui/credit";
import type { CanvasSection } from "@/lib/sites/data";
import { DESIGN_WIDTH } from "@/lib/editor/stage-coords";

export function PublicSiteView({
  sections,
  navTitles,
  navPages,
  pageTitle,
  breakpoint,
  onPageLink,
  resolveAsset,
  framed = false,
  showCredit = true,
}: {
  sections: CanvasSection[];
  navTitles: string[];
  navPages?: { id: string; title: string }[];
  pageTitle: string;
  breakpoint: "desktop" | "mobile";
  onPageLink?: (pageId: string) => void;
  resolveAsset?: (assetId: string | null) => string | undefined;
  framed?: boolean;
  showCredit?: boolean;
}) {
  const width = breakpoint === "desktop" ? DESIGN_WIDTH : 393;
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <div className="flex flex-1 flex-col items-center">
        <div
          className="w-full shrink-0"
          style={{ maxWidth: breakpoint === "desktop" ? width : 393 }}
        >
          <CanvasPreview
            sections={sections}
            navTitles={navTitles}
            navPages={navPages}
            label={pageTitle}
            breakpoint={breakpoint}
            framed={framed}
            onPageLink={onPageLink}
            resolveAsset={resolveAsset}
          />
        </div>
      </div>
      {showCredit ? <StudioloCredit /> : null}
    </div>
  );
}