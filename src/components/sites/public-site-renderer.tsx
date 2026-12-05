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
  creditHref,
}: {
  snapshot: SiteSnapshot;
  pageId: string;
  /** App-host prefix (`/s/slug`) or empty on custom domains. */
  basePath: string;
  creditHref?: string;
}) {
  const router = useRouter();
  const page = snapshot.pages.find((item) => item.id === pageId);
  const sections = canvasSectionsForPage(snapshot, pageId);
  const navPages = navPagesFromSnapshot(snapshot).map((item) => {
    const target = snapshot.pages.find((page) => page.id === item.id);
    const path = target?.path && target.path !== "/" ? target.path : "";
    return {
      ...item,
      href: `${basePath}${path}` || "/",
      current: item.id === pageId,
    };
  });

  return (
    <PublicSiteView
      sections={sections}
      navTitles={navTitlesFromSnapshot(snapshot)}
      navPages={navPages}
      pageTitle={page?.title ?? snapshot.name}
      framed={false}
      creditHref={creditHref}
      onPageLink={(id) => {
        const target = snapshot.pages.find((item) => item.id === id);
        if (!target) return;
        const suffix = target.path === "/" ? "" : target.path;
        router.push(`${basePath}${suffix}`);
      }}
    />
  );
}
