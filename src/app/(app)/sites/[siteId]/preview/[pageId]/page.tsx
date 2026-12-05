import type { Metadata } from "next";
import { unstable_noStore as noStore } from "next/cache";
import { DraftPreview } from "@/components/sites/draft-preview";
import { getPageCanvas, getSite, getSitePages } from "@/lib/sites/data";

export const metadata: Metadata = {
  title: "Preview · Studiolo",
  robots: { index: false, follow: false },
};

export default async function DraftPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string; pageId: string }>;
  searchParams: Promise<{ layout?: string }>;
}) {
  noStore();
  const { siteId, pageId } = await params;
  const query = await searchParams;
  const layout = query.layout === "mobile" ? "mobile" : "desktop";
  const site = await getSite(siteId);
  const pages = await getSitePages(siteId);
  const sections = await getPageCanvas(siteId, pageId);
  const navTitles = pages.filter((page) => page.inNav).map((page) => page.title);

  const assetUrls = await loadAssetUrls(siteId, sections);

  return (
    <DraftPreview
      site={{
        id: site.id,
        name: site.name,
        status: site.status,
        passwordOn: site.passwordOn,
        address: site.address,
        url: site.url,
        studioloAddress: site.studioloAddress,
        domain: site.domain,
        lastPublishedAt: site.lastPublishedAt,
      }}
      pages={pages}
      pageId={pageId}
      initialLayout={layout}
      sections={sections}
      navTitles={navTitles}
      desktopSeen={site.desktopLayoutSeenAt !== null}
      mobileSeen={site.mobileLayoutSeenAt !== null}
      resolveAsset={(assetId) =>
        assetId ? assetUrls.get(assetId) : undefined
      }
    />
  );
}

async function loadAssetUrls(
  siteId: string,
  sections: Awaited<ReturnType<typeof getPageCanvas>>,
) {
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const ids = new Set<string>();
  for (const section of sections) {
    for (const element of section.elements) {
      if (element.type !== "image") continue;
      const id = element.content.assetId;
      if (typeof id === "string") ids.add(id);
    }
  }
  const map = new Map<string, string>();
  if (!ids.size) return map;
  const { data } = await supabase
    .from("assets")
    .select("id, path")
    .eq("site_id", siteId)
    .in("id", [...ids]);
  const { createAdminClient } = await import("@/lib/supabase/admin");
  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return map;
  }
  for (const row of data ?? []) {
    const signed = await admin.storage
      .from("site-assets")
      .createSignedUrl(row.path, 3600);
    if (signed.data?.signedUrl) map.set(row.id, signed.data.signedUrl);
  }
  return map;
}