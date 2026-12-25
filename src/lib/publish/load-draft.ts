import "server-only";

import {
  createDoc,
  elementFromRow,
  layoutFromRow,
  pageFromRow,
  sectionFromRow,
} from "@/editor/doc";
import type { EditorDoc, ElementType } from "@/editor/types";
import {
  customQuestionsSchema,
  type CustomQuestion,
} from "@/lib/forms/custom-questions";
import { createAdminClient } from "@/lib/supabase/admin";

type LayoutRow = {
  id: string;
  element_id: string;
  breakpoint: "desktop" | "mobile";
  col_start: number;
  col_span: number;
  row_start: number;
  row_span: number;
  hidden: boolean;
  placement_source: "auto" | "manual";
  z_index?: number;
};

export type SiteDraftMeta = {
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

/** Full draft document for publishing (service role after ownership is checked). */
export async function loadDraftForPublish(
  siteId: string,
): Promise<{ site: SiteDraftMeta; doc: EditorDoc }> {
  const admin = createAdminClient();
  const { data: site, error: siteError } = await admin
    .from("sites")
    .select(
      "id, slug, name, draft_revision, seo_title, seo_description, og_asset_id, favicon_asset_id, custom_questions",
    )
    .eq("id", siteId)
    .is("deleted_at", null)
    .maybeSingle();
  if (siteError || !site) throw new Error("Could not load this site.");

  const [pages, sections, elementRows, assets] = await Promise.all([
    admin
      .from("pages")
      .select("id, title, slug, sort_order, in_nav, is_home")
      .eq("site_id", siteId)
      .order("sort_order", { ascending: true }),
    admin
      .from("sections")
      .select("id, page_id, name, sort_order")
      .eq("site_id", siteId)
      .order("sort_order", { ascending: true }),
    admin
      .from("elements")
      .select(
        "id, page_id, section_id, type, name, content, sort_order, element_layouts (id, element_id, breakpoint, col_start, col_span, row_start, row_span, hidden, placement_source, z_index)",
      )
      .eq("site_id", siteId)
      .order("sort_order", { ascending: true }),
    admin
      .from("assets")
      .select("id, path, mime, width, height, blur_data_url")
      .eq("site_id", siteId),
  ]);

  if (pages.error || sections.error || elementRows.error || assets.error) {
    throw new Error("Could not load this site.");
  }

  const revision =
    typeof site.draft_revision === "number" ? site.draft_revision : 0;
  const doc = createDoc(siteId, revision);
  doc.pages = pages.data.map(pageFromRow);
  doc.sections = sections.data.map(sectionFromRow);
  doc.elements = elementRows.data.map((row) =>
    elementFromRow({
      id: row.id,
      page_id: row.page_id,
      section_id: row.section_id,
      type: row.type as ElementType,
      name: row.name,
      content: row.content as Record<string, unknown>,
      sort_order: row.sort_order,
    }),
  );
  const layoutRows: LayoutRow[] = [];
  for (const row of elementRows.data) {
    for (const layout of row.element_layouts ?? []) {
      layoutRows.push(layout as LayoutRow);
    }
  }
  doc.layouts = layoutRows.map(layoutFromRow);

  const record: EditorDoc["assets"] = {};
  for (const row of assets.data) {
    record[row.id] = {
      path: row.path,
      mime: row.mime ?? undefined,
    };
  }
  doc.assets = record;

  const questionsParsed = customQuestionsSchema.safeParse(
    site.custom_questions ?? [],
  );
  const customQuestions = questionsParsed.success ? questionsParsed.data : [];

  return {
    site: {
      id: site.id,
      slug: site.slug,
      name: site.name,
      draftRevision: revision,
      seoTitle: site.seo_title,
      seoDescription: site.seo_description,
      ogAssetId: site.og_asset_id,
      faviconAssetId: site.favicon_asset_id,
      customQuestions,
    },
    doc,
  };
}
