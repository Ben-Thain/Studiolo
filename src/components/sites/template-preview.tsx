"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { Menu } from "@/components/ui/menu";
import { Segmented } from "@/components/ui/segmented";
import { CanvasPreview } from "@/components/sites/canvas-preview";
import { legacy12To96 } from "@/editor/grid";
import type { CanvasSection } from "@/lib/sites/data";
import { cn } from "@/lib/utils";
import type { TemplateFile } from "@/templates/schema";
import { DESIGN_WIDTH } from "@/lib/editor/stage-coords";

type PageRef = { id: string; title: string; slug: string };

function sectionsFor(
  template: TemplateFile,
  pageId: string,
  assetIds: Map<string, string>,
): CanvasSection[] {
  const pages = template.sections.filter(
    (section) => section.pageId === null || section.pageId === pageId,
  );
  return pages
    .slice()
    .sort(
      (a, b) =>
        Number(a.pageId !== null) - Number(b.pageId !== null) ||
        a.sortOrder - b.sortOrder,
    )
    .map((section) => ({
      id: section.id,
      name: section.name,
      siteWide: section.pageId === null,
      elements: template.elements
        .filter((element) => element.sectionId === section.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((element) => {
          const content = { ...element.content };
          if (typeof content.text === "string") {
            content.text = content.text.replaceAll(
              "{{site.name}}",
              template.sampleSiteName,
            );
          }
          if (typeof content.assetKey === "string") {
            content.assetId = assetIds.get(content.assetKey) ?? null;
            delete content.assetKey;
          }
          const boxes = template.layouts[element.id];
          const toBox = (box: (typeof boxes)["desktop"] | undefined) => {
            if (!box) return null;
            const columns = legacy12To96({
              col: box.colStart,
              span: box.colSpan,
            });
            return {
              col: columns.col,
              span: columns.span,
              row: box.rowStart,
              rows: box.rowSpan,
              hidden: box.hidden,
            };
          };
          return {
            id: element.id,
            type: element.type,
            name: element.name,
            content,
            sortOrder: element.sortOrder,
            desktop: toBox(boxes?.desktop),
            mobile: toBox(boxes?.mobile),
          };
        }),
    }));
}

export function TemplatePreview({
  template,
  initialPage,
  initialLayout,
  back,
  name,
}: {
  template: TemplateFile;
  initialPage?: string;
  initialLayout?: string;
  back: string;
  name?: string;
}) {
  const router = useRouter();
  const pages: PageRef[] = template.pages.map((page) => ({
    id: page.id,
    title: page.title,
    slug: page.slug,
  }));
  const home = pages.find(
    (page) => template.pages.find((item) => item.id === page.id)?.isHome,
  )!;
  const [pageId, setPageId] = useState(
    pages.find((page) => page.slug === initialPage)?.id ?? home.id,
  );
  const [layout, setLayout] = useState<"desktop" | "mobile">(
    initialLayout === "mobile" ? "mobile" : "desktop",
  );
  const [narrow, setNarrow] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(max-width: 899px)");
    const apply = () => setNarrow(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const apply = () => {
      if (layout === "mobile" || narrow) {
        setScale(1);
        setReady(true);
        return;
      }
      const inner = Math.max(320, viewport.clientWidth - 192);
      setScale(Math.min(1, inner / DESIGN_WIDTH));
      setReady(true);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [layout, narrow]);

  const assetIds = useMemo(() => {
    const map = new Map<string, string>();
    template.assets.forEach((asset, index) =>
      map.set(asset.key, `asset-${index}`),
    );
    return map;
  }, [template.assets]);

  const files = useMemo(() => {
    const map = new Map<string, string>();
    template.assets.forEach((asset, index) => {
      map.set(`asset-${index}`, `/templates/${template.id}/${asset.file}`);
    });
    return map;
  }, [template.assets, template.id]);

  const sections = sectionsFor(template, pageId, assetIds);
  const navPages = pages.filter((page) => {
    const source = template.pages.find((item) => item.id === page.id);
    return source?.inNav;
  });
  const current = pages.find((page) => page.id === pageId) ?? home;
  const shownLayout = narrow ? "mobile" : layout;

  function useTemplate() {
    const params = new URLSearchParams();
    params.set("template", template.id);
    params.set("focus", "name");
    if (name) params.set("name", name);
    if (narrow) {
      params.set("new", "1");
      params.set("step", "2");
    }
    const joiner = back.includes("?") ? "&" : "?";
    const base = back.split("?")[0] || "/sites";
    router.push(`${base}?${params.toString()}`);
    void joiner;
  }

  return (
    <div className="flex min-h-screen flex-col bg-surface-2">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-bg px-4 min-[900px]:px-6">
        <Link
          href={back}
          className="inline-flex h-11 items-center gap-1 text-base leading-6 text-ink min-[900px]:h-8 min-[900px]:text-sm"
        >
          <Icon name="chevron-left" size={20} className="min-[900px]:hidden" />
          <Icon
            name="chevron-left"
            size={16}
            className="hidden min-[900px]:block"
          />
          Back
        </Link>
        <span className="hidden h-4 w-px bg-line min-[900px]:block" />
        <span className="min-w-0 flex-1 truncate text-center text-sm font-medium text-ink min-[900px]:flex-none min-[900px]:text-left">
          {narrow ? template.name : template.name}
        </span>
        <span className="hidden text-[13px] text-ink-3 min-[900px]:inline">
          {template.audience}
        </span>
        <span className="flex-1" />
        <Button
          type="button"
          className="hidden min-[900px]:inline-flex"
          onClick={useTemplate}
        >
          Use this template
        </Button>
      </header>
      <div className="flex h-12 shrink-0 items-center gap-3 px-4 min-[900px]:h-8 min-[900px]:justify-center">
        <div className="flex h-12 w-full items-center justify-between rounded-control border border-line bg-bg min-[900px]:h-8 min-[900px]:w-fit">
          <Menu
            align="start"
            trigger={
              <button
                type="button"
                data-page-picker=""
                aria-label="Page"
                className="flex h-12 min-w-0 flex-1 items-center gap-2 px-3 text-[15px] leading-5 text-ink min-[900px]:h-8 min-[900px]:text-sm"
              >
                {current.title}
                <Icon name="chevron-down" size={12} />
              </button>
            }
            items={pages.map((page) => ({
              id: page.id,
              label: page.title,
              icon:
                page.id === pageId ? (
                  <Icon name="check" size={14} />
                ) : undefined,
              onSelect: () => setPageId(page.id),
            }))}
          />
          <span className="hidden h-4 w-px bg-line min-[900px]:block" />
          <div className="hidden px-1 min-[900px]:block">
            <Segmented
              bare
              compact
              label="Layout"
              value={layout}
              options={[
                { value: "desktop", label: "Desktop" },
                { value: "mobile", label: "Mobile" },
              ]}
              onChange={(value) =>
                setLayout(value === "mobile" ? "mobile" : "desktop")
              }
            />
          </div>
        </div>
        <span className="ml-auto text-[13px] text-ink-3 min-[900px]:hidden">
          {template.audience}
        </span>
      </div>
      <div
        ref={viewportRef}
        data-template-stage-viewport=""
        className="flex min-h-0 flex-1 justify-center overflow-auto px-6 py-6 min-[900px]:px-[96px]"
      >
        <div
          className="relative"
          style={{
            width:
              shownLayout === "mobile" ? 393 : Math.round(DESIGN_WIDTH * scale),
          }}
        >
          <div
            data-template-stage=""
            data-ready={ready ? "" : undefined}
            className={cn(
              "bg-bg shadow-float",
              shownLayout === "mobile" ? "w-[393px]" : "origin-top-left",
            )}
            style={
              shownLayout === "desktop"
                ? {
                    width: DESIGN_WIDTH,
                    transform: `scale(${scale})`,
                    transformOrigin: "top left",
                  }
                : undefined
            }
          >
            <CanvasPreview
              sections={sections}
              navTitles={navPages.map((page) => page.title)}
              navPages={navPages}
              label={`${template.name} preview`}
              breakpoint={shownLayout}
              framed={false}
              resolveAsset={(assetId) =>
                assetId ? files.get(assetId) : undefined
              }
              onPageLink={(id) => {
                if (pages.some((page) => page.id === id)) setPageId(id);
              }}
            />
            <footer className="flex items-center justify-between border-t border-line px-8 py-6 text-xs text-ink-3">
              <span>{template.sampleSiteName}</span>
              <span>Made with Studiolo</span>
            </footer>
          </div>
        </div>
      </div>
      <div className="sticky bottom-0 border-t border-line bg-bg p-4 min-[900px]:hidden">
        <Button
          type="button"
          size="touch"
          className="w-full"
          onClick={useTemplate}
        >
          Use this template
        </Button>
      </div>
    </div>
  );
}
