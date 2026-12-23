import type { EditorDoc, EditorElement, FontFamily } from "@/editor/types";
import type { CustomQuestion } from "@/lib/forms/custom-questions";
import type {
  SiteSnapshot,
  SnapshotAsset,
  SnapshotElement,
  SnapshotPage,
  SnapshotSection,
} from "@/lib/publish/types";

export type SnapshotDraft = {
  id: string;
  slug: string;
  name: string;
  draftRevision: number;
  seoTitle: string | null;
  seoDescription: string | null;
  ogAssetId: string | null;
  faviconAssetId: string | null;
  customQuestions: CustomQuestion[];
};

function fontsInDoc(doc: EditorDoc): FontFamily[] {
  const fonts = new Set<FontFamily>();
  for (const element of doc.elements) {
    if (element.type !== "text") continue;
    const family = element.content.fontFamily;
    if (typeof family === "string") fonts.add(family as FontFamily);
  }
  if (!fonts.size) fonts.add("Inter");
  return [...fonts];
}

function layoutOf(
  doc: EditorDoc,
  elementId: string,
  breakpoint: "desktop" | "mobile",
) {
  const item = doc.layouts.find(
    (row) => row.elementId === elementId && row.breakpoint === breakpoint,
  );
  if (!item) return null;
  return {
    col: item.col,
    span: item.span,
    row: item.row,
    rows: item.rows,
    hidden: item.hidden,
  };
}

function snapshotElement(
  element: EditorElement,
  doc: EditorDoc,
  assetMap: Map<string, SnapshotAsset>,
): SnapshotElement {
  const content = { ...element.content };
  if (element.type === "image" && typeof content.assetId === "string") {
    const resolved = assetMap.get(content.assetId);
    if (resolved) {
      content.asset = resolved;
    }
    delete content.assetId;
  }
  delete content.sample;
  return {
    id: element.id,
    sectionId: element.sectionId,
    type: element.type,
    name: element.name,
    sortOrder: element.sortOrder,
    content,
    desktop: layoutOf(doc, element.id, "desktop"),
    mobile: layoutOf(doc, element.id, "mobile"),
  };
}

function sectionRow(
  doc: EditorDoc,
  sectionId: string,
): SnapshotSection | undefined {
  const section = doc.sections.find((item) => item.id === sectionId);
  if (!section) return undefined;
  return {
    id: section.id,
    name: section.name,
    sortOrder: section.sortOrder,
  };
}

/** The published document, without copying files. Publish and the seed use this. */
export function assembleSnapshot(input: {
  site: SnapshotDraft;
  doc: EditorDoc;
  assetMap: Map<string, SnapshotAsset>;
  publishedAt: string;
}): SiteSnapshot {
  const { site, doc, assetMap, publishedAt } = input;
  const siteWideSections = doc.sections
    .filter((section) => section.pageId === null)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((section) => sectionRow(doc, section.id)!);

  const siteWideElements = doc.elements
    .filter((element) => {
      const section = doc.sections.find((s) => s.id === element.sectionId);
      return section?.pageId === null;
    })
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((element) => snapshotElement(element, doc, assetMap));

  const pages: SnapshotPage[] = doc.pages.map((page) => {
    const sections = doc.sections
      .filter((section) => section.pageId === page.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((section) => sectionRow(doc, section.id)!);
    const elements = doc.elements
      .filter((element) => element.pageId === page.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((element) => snapshotElement(element, doc, assetMap));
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

  const seoTitle = (site.seoTitle ?? site.name).trim() || site.name;
  const seoDescription = (site.seoDescription ?? "").trim();

  return {
    v: 1,
    siteId: site.id,
    slug: site.slug,
    name: site.name,
    publishedAt,
    seo: {
      title: seoTitle,
      description: seoDescription,
      ogImage: site.ogAssetId
        ? (assetMap.get(site.ogAssetId) ?? undefined)
        : undefined,
      favicon: site.faviconAssetId
        ? (assetMap.get(site.faviconAssetId) ?? undefined)
        : undefined,
    },
    pages,
    siteWide: {
      sections: siteWideSections,
      elements: siteWideElements,
    },
    fonts: fontsInDoc(doc),
    draftRevision: site.draftRevision,
    formSettings: { customQuestions: site.customQuestions },
  };
}
