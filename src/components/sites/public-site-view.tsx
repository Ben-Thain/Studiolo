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
  creditHref,
}: {
  sections: CanvasSection[];
  navTitles: string[];
  navPages?: { id: string; title: string }[];
  pageTitle: string;
  /** Omit to render both layouts and switch at 900px. */
  breakpoint?: "desktop" | "mobile";
  onPageLink?: (pageId: string) => void;
  resolveAsset?: (assetId: string | null) => string | undefined;
  framed?: boolean;
  showCredit?: boolean;
  creditHref?: string;
}) {
  const framedWidth =
    breakpoint === "mobile"
      ? 393
      : breakpoint === "desktop"
        ? DESIGN_WIDTH
        : undefined;
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <div className="flex flex-1 flex-col items-center">
        <div
          className="w-full shrink-0"
          style={framedWidth ? { maxWidth: framedWidth } : undefined}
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
            liveForm
          />
        </div>
      </div>
      {showCredit ? <StudioloCredit href={creditHref} /> : null}
    </div>
  );
}
