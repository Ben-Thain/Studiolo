import type { Metadata } from "next";
import { headers } from "next/headers";
import { TENANT_HEADER, TENANT_QUERY } from "@/lib/publish/tenant-host";
import { notFound } from "next/navigation";
import { PublicSiteRenderer } from "@/components/sites/public-site-renderer";
import {
  addressUrl,
  canonicalAddress,
  studioloCreditHref,
} from "@/lib/addresses";
import { getLiveSiteBySlug } from "@/lib/publish/live-site";
import { shouldCountPageView } from "@/lib/publish/page-view";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

type Props = {
  params: Promise<{ slug: string; path?: string[] }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function publicPath(segments: string[] | undefined): string {
  if (!segments?.length) return "/";
  return `/${segments.join("/")}`;
}

function canonicalHref(base: URL, pagePath: string): string {
  const root = base.href.endsWith("/") ? base.href.slice(0, -1) : base.href;
  if (pagePath === "/") return root;
  return `${root}${pagePath}`;
}

function metadataBaseFor(
  live: NonNullable<Awaited<ReturnType<typeof getLiveSiteBySlug>>>,
) {
  const address = canonicalAddress(
    { slug: live.slug },
    live.canonicalHost
      ? { hostname: live.canonicalHost, status: "connected" }
      : null,
  );
  return new URL(addressUrl(address));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, path } = await params;
  const live = await getLiveSiteBySlug(slug);
  if (!live)
    return { title: "Not found", robots: { index: false, follow: false } };
  const metadataBase = metadataBaseFor(live);
  if (live.passwordEnabled) {
    return {
      metadataBase,
      title: live.snapshot.name,
      robots: { index: false, follow: false },
    };
  }
  const { snapshot } = live;
  const og = snapshot.seo.ogImage?.url;
  const favicon = snapshot.seo.favicon?.url;
  return {
    metadataBase,
    title: snapshot.seo.title || snapshot.name,
    description: snapshot.seo.description || undefined,
    openGraph: og
      ? {
          images: [
            { url: og, width: snapshot.seo.ogImage?.width ?? undefined },
          ],
        }
      : undefined,
    icons: favicon ? { icon: favicon } : undefined,
    robots: { index: true, follow: true },
    alternates: {
      canonical: canonicalHref(metadataBase, publicPath(path)),
    },
  };
}

export default async function PublicSitePage({ params, searchParams }: Props) {
  const { slug, path: pathSegments } = await params;
  const live = await getLiveSiteBySlug(slug);
  if (!live) notFound();

  if (live.passwordEnabled) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-6">
        <p className="text-sm text-ink-2">This site is password protected.</p>
      </main>
    );
  }

  const wanted = publicPath(pathSegments);
  const page = live.snapshot.pages.find((item) => item.path === wanted);
  if (!page) notFound();

  const requestHeaders = await headers();
  const query = (await searchParams) ?? {};
  const tenantFlag = query[TENANT_QUERY];
  const basePath =
    requestHeaders.get(TENANT_HEADER) === "1" || tenantFlag === "1"
      ? ""
      : `/s/${live.slug}`;
  if (shouldCountPageView(requestHeaders)) {
    try {
      const admin = createAdminClient();
      await admin.rpc("increment_page_views", {
        site: live.siteId,
        d: new Date().toISOString().slice(0, 10),
      });
    } catch {
      /* views are best-effort */
    }
  }

  return (
    <PublicSiteRenderer
      snapshot={live.snapshot}
      pageId={page.id}
      basePath={basePath}
      creditHref={studioloCreditHref(live.slug)}
    />
  );
}
