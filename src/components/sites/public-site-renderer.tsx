import {
  canvasSectionsForPage,
  navPagesFromSnapshot,
} from "@/lib/publish/snapshot-to-canvas";
import type { SiteSnapshot } from "@/lib/publish/types";
import { PublicSiteView } from "./public-site-view";

export function PublicSiteRenderer({
  snapshot,
  pageId,
  basePath,
  creditHref,
}: {
  snapshot: SiteSnapshot;
  pageId: string;
  basePath: string;
  creditHref?: string;
}) {
  const page = snapshot.pages.find((item) => item.id === pageId);
  const sections = canvasSectionsForPage(snapshot, pageId);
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
      creditHref={creditHref}
    />
  );
}
