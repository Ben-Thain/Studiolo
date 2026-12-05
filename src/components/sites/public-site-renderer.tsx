"use client";

import { useRouter } from "next/navigation";
import {
  canvasSectionsForPage,
  navPagesFromSnapshot,
  navTitlesFromSnapshot,
} from "@/lib/publish/snapshot-to-canvas";
import type { SiteSnapshot } from "@/lib/publish/types";
import { PublicSiteView } from "./public-site-view";

export function PublicSiteRenderer({
  snapshot,
  pageId,
  basePath,
}: {
  snapshot: SiteSnapshot;
  pageId: string;
  /** App-host prefix (`/s/slug`) or empty on custom domains. */
  basePath: string;
}) {
  const router = useRouter();
  const page = snapshot.pages.find((item) => item.id === pageId);
  const sections = canvasSectionsForPage(snapshot, pageId);
  const navPages = navPagesFromSnapshot(snapshot);

  return (
    <PublicSiteView
      sections={sections}
      navTitles={navTitlesFromSnapshot(snapshot)}
      navPages={navPages}
      pageTitle={page?.title ?? snapshot.name}
      framed={false}
      onPageLink={(id) => {
        const target = snapshot.pages.find((item) => item.id === id);
        if (!target) return;
        const suffix = target.path === "/" ? "" : target.path;
        router.push(`${basePath}${suffix}`);
      }}
    />
  );
}
