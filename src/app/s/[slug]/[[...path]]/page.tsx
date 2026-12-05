import type { Metadata } from "next";
import { unstable_noStore as noStore } from "next/cache";
import { headers } from "next/headers";
import { isAppHost } from "@/lib/auth/routes";
import { getPublicEnv } from "@/lib/env";
import { resolveHost } from "@/lib/publish/host-map";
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

export const revalidate = 3600;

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
  const requestHeaders = await headers();
  const forwarded = requestHeaders
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.split(":")[0]
    ?.trim();
  const env = getPublicEnv();
  let canonicalHost = live.canonicalHost;
  if (
    forwarded &&
    !isAppHost(forwarded, {
      appUrl: env.NEXT_PUBLIC_APP_URL,
      rootDomain: env.NEXT_PUBLIC_ROOT_DOMAIN,
    })
  ) {
    const resolved = await resolveHost(forwarded);
    canonicalHost = resolved?.canonicalHost || forwarded;
  }
  const metadataBase = metadataBaseFor({ ...live, canonicalHost });
  if (live.passwordEnabled) {
    return {
      metadataBase,
      title: live.snapshot.name,
      robots: { index: false, follow: false },
    };
  }
  const { snapshot } = live;
  const page = snapshot.pages.find((item) => item.path === publicPath(path));
  if (!page) {
    return {
      metadataBase,
      title: "Page not found",
      robots: { index: false, follow: false },
    };
  }
  const title =
    page.path !== "/"
      ? `${page.title} — ${snapshot.name}`
      : snapshot.seo.title || snapshot.name;
  const og = snapshot.seo.ogImage?.url;
  const favicon = snapshot.seo.favicon?.url;
  const generatedIcon = "icon";
  const generatedOg = "opengraph-image";
  return {
    metadataBase,
    title,
    description: snapshot.seo.description || undefined,
    openGraph: {
      images: [
        og
          ? { url: og, width: 1200, height: 630 }
          : { url: generatedOg, width: 1200, height: 630 },
      ],
    },
    twitter: {
      card: "summary_large_image",
      images: [og ?? generatedOg],
    },
    icons: favicon
      ? { icon: favicon }
      : {
          icon: [
            { url: generatedIcon, sizes: "32x32" },
            { url: `${generatedIcon}?size=180`, sizes: "180x180" },
            { url: `${generatedIcon}?size=512`, sizes: "512x512" },
          ],
        },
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
    noStore();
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
  // Counts cache misses only. A CDN or data-cache hit never reaches this.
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
