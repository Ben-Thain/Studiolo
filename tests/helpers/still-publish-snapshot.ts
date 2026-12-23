import { readFileSync } from "node:fs";
import { join } from "node:path";
import { legacy12To96 } from "@/editor/grid";
import type { SiteSnapshot, SnapshotElement } from "@/lib/publish/types";
import { templateSchema, type TemplateFile } from "@/templates/schema";

function loadStillTemplate(): TemplateFile {
  const raw = readFileSync(
    join(process.cwd(), "src/templates/still/template.json"),
    "utf8",
  );
  return templateSchema.parse(JSON.parse(raw));
}

function elementFromTemplate(
  template: TemplateFile,
  element: TemplateFile["elements"][0],
  siteName: string,
): SnapshotElement {
  const content = { ...element.content };
  if (typeof content.text === "string") {
    content.text = content.text.replaceAll("{{site.name}}", siteName);
  }
  if ("assetKey" in content) delete content.assetKey;
  delete content.sample;

  const boxes = template.layouts[element.id];
  const toBox = (key: "desktop" | "mobile") => {
    const box = boxes?.[key];
    if (!box) return null;
    const columns = legacy12To96({ col: box.colStart, span: box.colSpan });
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
    sectionId: element.sectionId,
    type: element.type,
    name: element.name,
    sortOrder: element.sortOrder,
    content,
    desktop: toBox("desktop"),
    mobile: toBox("mobile"),
  };
}

/** Published Still snapshot with stable template element ids (for pin/project tests). */
export function stillPublishSnapshot(): SiteSnapshot {
  const template = loadStillTemplate();
  const siteName = template.sampleSiteName;

  const siteWideSections = template.sections
    .filter((s) => s.pageId === null)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((s) => ({ id: s.id, name: s.name, sortOrder: s.sortOrder }));

  const siteWideElements = template.elements
    .filter((el) => {
      const section = template.sections.find((s) => s.id === el.sectionId);
      return section?.pageId === null;
    })
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((el) => elementFromTemplate(template, el, siteName));

  const pages = template.pages.map((page) => {
    const sections = template.sections
      .filter((s) => s.pageId === page.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((s) => ({ id: s.id, name: s.name, sortOrder: s.sortOrder }));
    const elements = template.elements
      .filter((el) => el.pageId === page.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((el) => elementFromTemplate(template, el, siteName));
    return {
      id: page.id,
      title: page.title,
      path: page.isHome ? "/" : `/${page.slug}`,
      inNav: page.inNav,
      isHome: page.isHome,
      sections,
      elements,
    };
  });

  return {
    v: 1,
    siteId: "00000000-0000-4000-8000-000000000099",
    slug: "still-test",
    name: siteName,
    publishedAt: "2026-01-01T00:00:00.000Z",
    seo: { title: siteName, description: "" },
    pages,
    siteWide: { sections: siteWideSections, elements: siteWideElements },
    fonts: ["Inter"],
    draftRevision: 1,
  };
}
