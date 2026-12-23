import Link from "next/link";
import type { CSSProperties } from "react";
import { liveSrcsetWidths } from "@/lib/publish/asset-transform-params";
import {
  liveAssetLoader,
  liveAssetSrcSet,
} from "@/lib/publish/live-asset-loader";
import {
  gridPlacement,
  GRID_TEMPLATE,
  ROW_UNIT_PX,
} from "@/lib/publish/site-grid";
import {
  lineHeightForSize,
  mobileFontSize,
  trackingForSize,
} from "@/lib/publish/site-type";
import type { CustomQuestion } from "@/lib/forms/custom-questions";
import type { SiteSnapshot } from "@/lib/publish/types";
import { ContactFormIsland } from "@/components/sites/contact-form-island";
import type {
  CanvasElement,
  CanvasLayout,
  CanvasSection,
} from "@/lib/sites/data";
import { cn } from "@/lib/utils";

function place(layout: CanvasLayout): CSSProperties {
  return gridPlacement({
    col: layout.col,
    span: layout.span,
    row: layout.row,
    rows: layout.rows,
  });
}

function pageHref(
  snapshot: SiteSnapshot,
  pageId: string,
  basePath: string,
): string | undefined {
  const target = snapshot.pages.find((item) => item.id === pageId);
  if (!target) return undefined;
  const suffix = target.path === "/" ? "" : target.path;
  return `${basePath}${suffix}` || "/";
}

function LiveElement({
  element,
  mobile,
  snapshot,
  basePath,
  navPages,
  priorityImage,
  pageId,
  returnPath,
}: {
  element: CanvasElement;
  mobile: boolean;
  snapshot: SiteSnapshot;
  basePath: string;
  pageId: string;
  returnPath: string;
  navPages: {
    id: string;
    title: string;
    href: string;
    current?: boolean;
  }[];
  priorityImage?: boolean;
}) {
  const c = element.content;
  if (element.type === "text") {
    const desktopSize = Number(c.fontSize ?? 16);
    const size = mobile ? mobileFontSize(desktopSize) : desktopSize;
    const link = c.link as { kind?: string; value?: string } | undefined;
    const text = String(c.text ?? "");
    const body = (
      <span
        className="whitespace-pre-line text-ink"
        style={{
          fontSize: size,
          fontFamily: String(c.fontFamily ?? "Inter"),
          lineHeight: lineHeightForSize(desktopSize),
          fontWeight: Number(c.fontWeight ?? 400) === 500 ? 500 : 400,
          textAlign: (c.align as CSSProperties["textAlign"]) ?? "left",
          letterSpacing: trackingForSize(desktopSize),
        }}
      >
        {text}
      </span>
    );
    if (link?.kind === "page" && link.value) {
      const href = pageHref(snapshot, link.value, basePath);
      if (href) {
        return (
          <Link href={href} className="text-left">
            {body}
          </Link>
        );
      }
    }
    if (link?.kind === "email" && link.value) {
      return (
        <a href={`mailto:${link.value}`} className="text-left">
          {body}
        </a>
      );
    }
    return body;
  }
  if (element.type === "nav") {
    return (
      <ul
        className={cn(
          "flex flex-wrap gap-x-6 gap-y-1 text-sm leading-5 text-ink-2",
          !mobile && "justify-end",
        )}
      >
        {navPages.map((page) => (
          <li key={page.id}>
            <Link
              href={page.href}
              aria-current={page.current ? "page" : undefined}
            >
              {page.title}
            </Link>
          </li>
        ))}
      </ul>
    );
  }
  if (element.type === "image") {
    const asset = c.asset as
      | {
          url?: string;
          width?: number | null;
          height?: number | null;
          blurDataUrl?: string | null;
        }
      | undefined;
    const src = asset?.url;
    const layout = mobile ? element.mobile : element.desktop;
    if (src?.startsWith("/api/assets/") && asset?.width && asset.height) {
      const widths = liveSrcsetWidths(asset.width);
      const displayWidth = widths[widths.length - 1] ?? 640;
      const imageSrc = liveAssetLoader({
        src,
        width: displayWidth,
        quality: 75,
      });
      const srcSet = liveAssetSrcSet(src, asset.width);
      const sizes = `${Math.max(1, Math.round(((layout?.span ?? 96) / 96) * 100))}vw`;
      return (
        // eslint-disable-next-line @next/next/no-img-element -- sized via /api/assets srcset
        <img
          src={imageSrc}
          srcSet={srcSet || undefined}
          sizes={sizes}
          alt={String(c.alt ?? "")}
          decoding={priorityImage ? "sync" : "async"}
          fetchPriority={priorityImage ? "high" : undefined}
          className="absolute inset-0 h-full w-full object-cover"
        />
      );
    }
    if (src) {
      return (
        // eslint-disable-next-line @next/next/no-img-element -- non-published asset URLs only
        <img
          src={src}
          alt={String(c.alt ?? "")}
          className="absolute inset-0 h-full w-full object-cover"
        />
      );
    }
    return null;
  }
  if (element.type === "form") {
    const buttonLabel = String(c.buttonLabel ?? "Send");
    const questions =
      (snapshot.formSettings?.customQuestions as
        CustomQuestion[] | undefined) ?? [];
    return (
      <ContactFormIsland
        siteId={snapshot.siteId}
        pageId={pageId}
        buttonLabel={buttonLabel}
        questions={questions}
        mobile={mobile}
        returnUrl={returnPath}
      />
    );
  }
  return null;
}

function SectionGrid({
  section,
  mobile,
  snapshot,
  basePath,
  navPages,
  priorityId,
  pageId,
  returnPath,
}: {
  section: CanvasSection;
  mobile: boolean;
  snapshot: SiteSnapshot;
  basePath: string;
  pageId: string;
  returnPath: string;
  navPages: {
    id: string;
    title: string;
    href: string;
    current?: boolean;
  }[];
  priorityId?: string;
}) {
  const placed = section.elements.filter((element) => {
    const layout = mobile ? element.mobile : element.desktop;
    return layout && !layout.hidden;
  });
  const hasForm = placed.some((element) => element.type === "form");
  return (
    <div
      data-section={section.name}
      className={cn("grid px-8 py-4", hasForm && !mobile && "pb-24")}
      style={{
        gridTemplateColumns: GRID_TEMPLATE,
        gridAutoRows: `${ROW_UNIT_PX}px`,
      }}
    >
      {placed.map((element) => {
        const base = mobile ? element.mobile : element.desktop;
        if (!base) return null;
        const questionCount =
          element.type === "form"
            ? (snapshot.formSettings?.customQuestions?.length ?? 0)
            : 0;
        const layout =
          element.type === "form" && questionCount > 0
            ? { ...base, rows: base.rows + questionCount * 10 }
            : base;
        return (
          <div
            key={element.id}
            data-element={element.name}
            className="relative min-w-0"
            style={place(layout)}
          >
            <LiveElement
              element={element}
              mobile={mobile}
              snapshot={snapshot}
              basePath={basePath}
              navPages={navPages}
              priorityImage={element.id === priorityId}
              pageId={pageId}
              returnPath={returnPath}
            />
          </div>
        );
      })}
    </div>
  );
}

export function LiveSiteCanvas({
  sections,
  snapshot,
  basePath,
  navPages,
  pageTitle,
  pageId,
  returnPath,
}: {
  sections: CanvasSection[];
  snapshot: SiteSnapshot;
  basePath: string;
  pageId: string;
  returnPath: string;
  navPages: {
    id: string;
    title: string;
    href: string;
    current?: boolean;
  }[];
  pageTitle: string;
}) {
  const priorityFor = (useMobile: boolean) =>
    sections
      .flatMap((section) => section.elements)
      .find((element) => {
        if (element.type !== "image") return false;
        const layout = useMobile ? element.mobile : element.desktop;
        return layout && !layout.hidden;
      })?.id;

  const grids = (useMobile: boolean) =>
    sections.map((section) => (
      <SectionGrid
        key={section.id}
        section={section}
        mobile={useMobile}
        snapshot={snapshot}
        basePath={basePath}
        navPages={navPages}
        priorityId={priorityFor(useMobile)}
        pageId={pageId}
        returnPath={returnPath}
      />
    ));

  return (
    <div role="region" aria-label={pageTitle} className="bg-bg">
      <div data-preview="mobile" className="min-[900px]:hidden">
        {grids(true)}
      </div>
      <div data-preview="desktop" className="hidden min-[900px]:block">
        {grids(false)}
      </div>
    </div>
  );
}
