/**
 * Rebuild the seeded live snapshots from the seeded drafts.
 * e2e-db.sh runs this after seed.sql. It does not touch a hosted database
 * and it does not edit migrations. Asset files are not copied: seed images
 * have no storage objects.
 */
import pg from "pg";
import type { EditorDoc, ElementType } from "../src/editor/types.ts";
import { assembleSnapshot } from "../src/lib/publish/assemble-snapshot.ts";

if (process.env.PGPASSWORD === "") {
  delete process.env.PGPASSWORD;
}
const url =
  process.env.E2E_DB_URL ??
  "postgresql://ubuntu@/studiolo_e2e?host=/var/run/postgresql";
const SITES = [
  "5a000000-0000-4000-8000-000000000011",
  "5a000000-0000-4000-8000-000000000012",
];

const client = new pg.Client({ connectionString: url });
await client.connect();

try {
  for (const siteId of SITES) {
    const site = await client.query<{
      id: string;
      slug: string;
      name: string;
      draft_revision: number;
      seo_title: string | null;
      seo_description: string | null;
      og_asset_id: string | null;
      favicon_asset_id: string | null;
      live_publish_id: string | null;
    }>(
      `select id::text, slug, name, draft_revision, seo_title, seo_description,
              og_asset_id::text, favicon_asset_id::text, live_publish_id::text
       from public.sites where id = $1 and deleted_at is null`,
      [siteId],
    );
    const row = site.rows[0];
    if (!row?.live_publish_id) continue;

    const pages = await client.query(
      `select id::text, title, slug, sort_order, in_nav, is_home
       from public.pages where site_id = $1 order by sort_order`,
      [siteId],
    );
    const sections = await client.query(
      `select id::text, page_id::text, name, sort_order
       from public.sections where site_id = $1 order by sort_order`,
      [siteId],
    );
    const elements = await client.query(
      `select id::text, page_id::text, section_id::text, type, name, content, sort_order
       from public.elements where site_id = $1 order by sort_order`,
      [siteId],
    );
    const layouts = await client.query(
      `select l.element_id::text, l.breakpoint, l.col_start, l.col_span,
              l.row_start, l.row_span, l.hidden
       from public.element_layouts l
       join public.elements e on e.id = l.element_id
       where e.site_id = $1`,
      [siteId],
    );

    const doc: EditorDoc = {
      siteId,
      revision: row.draft_revision,
      pages: pages.rows.map((page) => ({
        id: page.id,
        title: page.title,
        slug: page.slug,
        sortOrder: page.sort_order,
        inNav: page.in_nav,
        isHome: page.is_home,
      })),
      sections: sections.rows.map((section) => ({
        id: section.id,
        pageId: section.page_id,
        name: section.name,
        sortOrder: section.sort_order,
      })),
      elements: elements.rows.map((element) => ({
        id: element.id,
        pageId: element.page_id,
        sectionId: element.section_id,
        type: element.type as ElementType,
        name: element.name,
        content: element.content ?? {},
        sortOrder: element.sort_order,
      })),
      layouts: layouts.rows.map((layout) => ({
        id: layout.element_id + layout.breakpoint,
        elementId: layout.element_id,
        breakpoint: layout.breakpoint,
        col: layout.col_start,
        span: layout.col_span,
        row: layout.row_start,
        rows: layout.row_span,
        hidden: layout.hidden,
        placementSource: "manual" as const,
      })),
    };

    const snapshot = assembleSnapshot({
      site: {
        id: row.id,
        slug: row.slug,
        name: row.name,
        draftRevision: row.draft_revision,
        seoTitle: row.seo_title,
        seoDescription: row.seo_description,
        ogAssetId: row.og_asset_id,
        faviconAssetId: row.favicon_asset_id,
      },
      doc,
      assetMap: new Map(),
      publishedAt: new Date().toISOString(),
    });

    // site_publishes is insert-only, so a new row replaces the seed stub.
    const inserted = await client.query<{ id: string }>(
      `insert into public.site_publishes (site_id, snapshot, published_by)
       values ($1, $2::jsonb, '5a000000-0000-4000-8000-000000000001')
       returning id::text`,
      [siteId, JSON.stringify(snapshot)],
    );
    const publishId = inserted.rows[0]?.id;
    if (!publishId) throw new Error(`no publish row for ${row.slug}`);
    await client.query(
      `update public.sites set live_publish_id = $2 where id = $1`,
      [siteId, publishId],
    );
    console.log(`seed snapshot ${row.slug} pages=${snapshot.pages.length}`);
  }
} finally {
  await client.end();
}
