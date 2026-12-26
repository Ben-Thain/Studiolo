import {
  canvasSectionsForPage,
  navPagesFromSnapshot,
} from "@/lib/publish/snapshot-to-canvas";
import type { SiteSnapshot } from "@/lib/publish/types";
import { PublicSiteView } from "./public-site-view";

import type { ClientLinkServiceRow } from "@/lib/client-links/types";

export function PublicSiteRenderer({
  snapshot,
  pageId,
  basePath,
  creditHref,
  services,
  viewBeacon,
}: {
  snapshot: SiteSnapshot;
  pageId: string;
  basePath: string;
  creditHref?: string;
  services?: ClientLinkServiceRow[];
  viewBeacon?: { siteId: string; pageId: string };
}) {
  const page = snapshot.pages.find((item) => item.id === pageId);
  const sections = canvasSectionsForPage(snapshot, pageId);
  const pathSuffix = page?.path && page.path !== "/" ? page.path : "";
  const returnPath = `${basePath}${pathSuffix}` || "/";

  const navPages = navPagesFromSnapshot(snapshot).map((item) => {
    const target = snapshot.pages.find((p) => p.id === item.id);
    const path = target?.path && target.path !== "/" ? target.path : "";
    return {
      id: item.id,
      title: item.title,
      href: `${basePath}${path}` || "/",
      current: item.id === pageId,
    };
  });

  return (
    <PublicSiteView
      sections={sections}
      snapshot={snapshot}
      navPages={navPages}
      pageTitle={page?.title ?? snapshot.name}
      basePath={basePath}
      pageId={pageId}
      returnPath={returnPath}
      creditHref={creditHref}
      services={services}
      viewBeacon={viewBeacon}
    />
  );
}
