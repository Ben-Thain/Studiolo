import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DesktopSiteRootRedirect } from "@/components/sites/desktop-site-root-redirect";
import { SiteMobilePreview } from "@/components/sites/site-mobile-preview";
import {
  getPageCanvas,
  getSite,
  getSitePages,
  homePageOf,
} from "@/lib/sites/data";
import { loadPreviewAssetUrls } from "@/lib/sites/preview-asset-urls";

// /sites/[siteId]: desktop → editor; phone → read-only preview in SiteShell.
export default async function SitePage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { siteId } = await params;
  const query = await searchParams;
  const [site, pages] = await Promise.all([getSite(siteId), getSitePages(siteId)]);
  const home = homePageOf(pages);
  if (!home) notFound();
  const pageId =
    query.page && pages.some((p) => p.id === query.page)
      ? query.page
      : home.id;
  const sections = await getPageCanvas(siteId, pageId);
  const assetMap = await loadPreviewAssetUrls(siteId, sections).catch(
    () => new Map<string, string>(),
  );
  const navTitles = pages.filter((p) => p.inNav).map((p) => p.title);
  const sitePage = pages.find((p) => p.id === pageId);

  return (
    <>
      <DesktopSiteRootRedirect siteId={siteId} homePageId={home.id} />
      <h1 className="sr-only">
        Preview: {sitePage?.title ?? home.title}
      </h1>
      <Suspense fallback={null}>
        <SiteMobilePreview
          siteId={siteId}
          siteName={site.name}
          pages={pages}
          homePageId={home.id}
          initialSections={sections}
          initialPageId={pageId}
          navTitles={navTitles}
          assetUrls={Object.fromEntries(assetMap)}
        />
      </Suspense>
    </>
  );
}