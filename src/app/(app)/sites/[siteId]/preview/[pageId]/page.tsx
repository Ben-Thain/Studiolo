import type { Metadata } from "next";
import { unstable_noStore as noStore } from "next/cache";
import { DraftPreview } from "@/components/sites/draft-preview";
import { getPageCanvas, getSite, getSitePages } from "@/lib/sites/data";
import { loadPreviewAssetUrls } from "@/lib/sites/preview-asset-urls";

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
  const [{ siteId, pageId }, query] = await Promise.all([params, searchParams]);
  const layout = query.layout === "mobile" ? "mobile" : "desktop";
  const [site, pages, sections] = await Promise.all([
    getSite(siteId),
    getSitePages(siteId),
    getPageCanvas(siteId, pageId),
  ]);
  const navTitles = pages
    .filter((page) => page.inNav)
    .map((page) => page.title);

  const assetUrls = await loadPreviewAssetUrls(siteId, sections);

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
        clientLinks: [],
      }}
      pages={pages}
      pageId={pageId}
      initialLayout={layout}
      sections={sections}
      navTitles={navTitles}
      desktopSeen={site.desktopLayoutSeenAt !== null}
      mobileSeen={site.mobileLayoutSeenAt !== null}
      assetUrls={Object.fromEntries(assetUrls)}
    />
  );
}