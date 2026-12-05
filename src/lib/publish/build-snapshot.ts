import "server-only";

import type { EditorDoc, EditorElement, FontFamily } from "@/editor/types";
import { publishAssetUrl } from "@/lib/publish/asset-url";
import type {
  SiteSnapshot,
  SnapshotAsset,
  SnapshotElement,
  SnapshotPage,
  SnapshotSection,
} from "@/lib/publish/types";
import type { SiteDraftMeta } from "@/lib/publish/load-draft";
import type { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "site-assets";

type Admin = ReturnType<typeof createAdminClient>;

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

function assetIdsInContent(content: Record<string, unknown>): string[] {
  const id = content.assetId;
  return typeof id === "string" && id.length > 0 ? [id] : [];
}

function collectAssetIds(
  doc: EditorDoc,
  ogAssetId: string | null,
  faviconAssetId: string | null,
): Set<string> {
  const ids = new Set<string>();
  for (const element of doc.elements) {
    for (const id of assetIdsInContent(element.content)) ids.add(id);
  }
  if (ogAssetId) ids.add(ogAssetId);
  if (faviconAssetId) ids.add(faviconAssetId);
  return ids;
}

function snapshotElement(
  element: EditorElement,
  doc: EditorDoc,
  publishId: string,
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

async function copyPublishAssets(
  admin: Admin,
  siteId: string,
  publishId: string,
  doc: EditorDoc,
  assetIds: Set<string>,
): Promise<Map<string, SnapshotAsset>> {
  const bucket = admin.storage.from(BUCKET);
  const map = new Map<string, SnapshotAsset>();
  const rows = await admin
    .from("assets")
    .select("id, path, width, height, blur_data_url")
    .eq("site_id", siteId)
    .in("id", [...assetIds]);
  if (rows.error) throw new Error("Could not publish assets.");
  for (const row of rows.data ?? []) {
    const ext = row.path.includes(".")
      ? row.path.slice(row.path.lastIndexOf("."))
      : ".webp";
    const dest = `${siteId}/published/${publishId}/${row.id}${ext}`;
    const { error } = await bucket.copy(row.path, dest);
    if (error) throw new Error("Could not publish assets.");
    map.set(row.id, {
      url: publishAssetUrl(publishId, row.id),
      width: row.width,
      height: row.height,
      blurDataUrl: row.blur_data_url,
    });
  }
  return map;
}

export async function buildAndStoreSnapshot(
  admin: Admin,
  site: SiteDraftMeta,
  doc: EditorDoc,
  publishId: string,
  publishedAt: string,
): Promise<SiteSnapshot> {
  const assetIds = collectAssetIds(doc, site.ogAssetId, site.faviconAssetId);
  const assetMap = await copyPublishAssets(
    admin,
    site.id,
    publishId,
    doc,
    assetIds,
  );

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
    .map((element) => snapshotElement(element, doc, publishId, assetMap));

  const pages: SnapshotPage[] = doc.pages.map((page) => {
    const sections = doc.sections
      .filter((section) => section.pageId === page.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((section) => sectionRow(doc, section.id)!);
    const elements = doc.elements
      .filter((element) => element.pageId === page.id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((element) => snapshotElement(element, doc, publishId, assetMap));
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

  const snapshot: SiteSnapshot = {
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
  };

  return snapshot;
}
