import type { Metadata } from "next";
import { unstable_noStore as noStore } from "next/cache";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { PublicSiteRenderer } from "@/components/sites/public-site-renderer";
import {
  addressUrl,
  canonicalAddress,
  studioloCreditHref,
} from "@/lib/addresses";
import { isAppHost } from "@/lib/auth/routes";
import { getPublicEnv } from "@/lib/env";
import { resolveHost } from "@/lib/publish/host-map";
import {
  canonicalHostForLive,
  generatedIconPath,
  generatedOgPath,
  liveBasePath,
} from "@/lib/publish/live-metadata";
import { getLiveSiteBySlug } from "@/lib/publish/live-site";
import { shouldCountPageView } from "@/lib/publish/page-view";
import {
  BASE_PATH_HEADER,
  CLIENT_HOST_HEADER,
  GATE_UNLOCKED_HEADER,
  resolveHostLookupKey,
  TENANT_HEADER,
  TENANT_QUERY,
} from "@/lib/publish/tenant-host";
import { createAdminClient } from "@/lib/supabase/admin";

type SearchParams = Record<string, string | string[] | undefined> | undefined;

function publicPath(segments: string[] | undefined): string {
  if (!segments?.length) return "/";
  return `/${segments.join("/")}`;
}

export function canonicalHref(base: URL, pagePath: string): string {
  const root = base.href.endsWith("/") ? base.href.slice(0, -1) : base.href;
  if (pagePath === "/") return root;
  return `${root}${pagePath}`;
}

export function metadataBaseFor(
  live: NonNullable<Awaited<ReturnType<typeof getLiveSiteBySlug>>>,
  canonicalHost: string | null,
) {
  const address = canonicalAddress(
    { slug: live.slug },
    canonicalHost ? { hostname: canonicalHost, status: "connected" } : null,
  );
  const base = new URL(addressUrl(address));
  if (!base.pathname.endsWith("/")) {
    base.pathname = `${base.pathname}/`;
  }
  return base;
}

async function requestContext(
  slug: string,
  query: Record<string, string | string[] | undefined>,
) {
  const requestHeaders = await headers();
  const env = getPublicEnv();
  const host = requestHeaders.get("host")?.split(":")[0]?.trim() ?? "";
  const hostIsApp = isAppHost(host, {
    appUrl: env.NEXT_PUBLIC_APP_URL,
    rootDomain: env.NEXT_PUBLIC_ROOT_DOMAIN,
  });
  const middlewareClientHost = requestHeaders
    .get(CLIENT_HOST_HEADER)
    ?.split(":")[0]
    ?.trim();
  if (requestHeaders.get(TENANT_HEADER) === "1" && middlewareClientHost) {
    const lookup = resolveHostLookupKey(middlewareClientHost, env);
    if (lookup) {
      const resolved = await resolveHost(lookup);
      if (resolved?.slug === slug) {
        return {
          requestHeaders,
          basePath: "",
          onAppHost: false,
          resolvedSlug: resolved.slug,
          resolvedCanonical: resolved.canonicalHost,
        };
      }
    }
  }
  const forwarded = requestHeaders
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.split(":")[0]
    ?.trim();
  let clientHost = middlewareClientHost ?? host;
  const spoofed =
    forwarded &&
    !isAppHost(forwarded, {
      appUrl: env.NEXT_PUBLIC_APP_URL,
      rootDomain: env.NEXT_PUBLIC_ROOT_DOMAIN,
    })
      ? forwarded
      : null;
  let resolvedSlug: string | null = null;
  let resolvedCanonical: string | null = null;
  let lookup = resolveHostLookupKey(clientHost, env);
  if (lookup) {
    const resolved = await resolveHost(lookup);
    resolvedSlug = resolved?.slug ?? null;
    resolvedCanonical = resolved?.canonicalHost ?? null;
  }
  if (!middlewareClientHost && spoofed) {
    const spoofLookup = resolveHostLookupKey(spoofed, env);
    if (spoofLookup) {
      const resolved = await resolveHost(spoofLookup);
      if (resolved?.slug === slug) {
        clientHost = spoofed;
        resolvedSlug = resolved.slug;
        resolvedCanonical = resolved.canonicalHost;
        lookup = spoofLookup;
      }
    }
  }
  const tenantQuery = query[TENANT_QUERY] === "1";
  const tenantSignal = requestHeaders.get(TENANT_HEADER) === "1" || tenantQuery;
  let tenant =
    (tenantSignal &&
      (!hostIsApp || requestHeaders.get(TENANT_HEADER) === "1")) ||
    resolvedSlug === slug;
  if (!tenant && hostIsApp && tenantQuery) {
    tenant = requestHeaders.get(TENANT_HEADER) === "1";
  }
  const onAppHost = hostIsApp && !tenant;
  const middlewareBasePath = requestHeaders.get(BASE_PATH_HEADER);
  const basePath = tenant
    ? ""
    : (middlewareBasePath ?? liveBasePath(onAppHost, tenant, slug));
  return {
    requestHeaders,
    basePath,
    onAppHost,
    resolvedSlug,
    resolvedCanonical,
  };
}

export async function livePublicMetadata(
  slug: string,
  pathSegments: string[] | undefined,
  searchParams?: Promise<SearchParams>,
): Promise<Metadata> {
  const live = await getLiveSiteBySlug(slug);
  if (!live)
    return { title: "Not found", robots: { index: false, follow: false } };
  const query = (await searchParams) ?? {};
  const path = publicPath(pathSegments);
  const ctx = await requestContext(slug, query);
  let canonicalHost = canonicalHostForLive(
    live,
    ctx.resolvedSlug,
    ctx.resolvedCanonical,
  );
  if (!canonicalHost && ctx.basePath === "" && live.canonicalHost) {
    canonicalHost = live.canonicalHost;
  }
  const metadataHost = ctx.onAppHost ? null : canonicalHost;
  const metadataBase = metadataBaseFor(live, metadataHost);
  if (live.passwordEnabled) {
    return {
      metadataBase,
      title: live.snapshot.name,
      robots: { index: false, follow: false },
    };
  }
  const { snapshot } = live;
  const page = snapshot.pages.find((item) => item.path === path);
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
  const v = live.publishId;
  const icon32 = generatedIconPath(ctx.basePath, slug, v);
  const icon180 = generatedIconPath(ctx.basePath, slug, v, 180);
  const icon512 = generatedIconPath(ctx.basePath, slug, v, 512);
  const generatedOg = generatedOgPath(ctx.basePath, slug, v);
  const metaUrl = (path: string) =>
    new URL(
      path,
      canonicalHost ? `https://${canonicalHost}` : metadataBase.origin,
    ).href;
  const ogImage = og
    ? { url: og, width: 1200, height: 630 }
    : { url: metaUrl(generatedOg), width: 1200, height: 630 };
  return {
    metadataBase,
    title,
    description: snapshot.seo.description || undefined,
    openGraph: { images: [ogImage] },
    twitter: {
      card: "summary_large_image",
      images: [og ? og : metaUrl(generatedOg)],
    },
    icons: favicon
      ? { icon: favicon }
      : {
          icon: [
            { url: metaUrl(icon32), sizes: "32x32" },
            { url: metaUrl(icon180), sizes: "180x180" },
            { url: metaUrl(icon512), sizes: "512x512" },
          ],
        },
    robots: { index: true, follow: true },
    alternates: {
      canonical: canonicalHref(metadataBase, path),
    },
  };
}

export async function LivePublicPage({
  slug,
  pathSegments,
  searchParams,
  unlockedProtected = false,
}: {
  slug: string;
  pathSegments: string[] | undefined;
  searchParams?: Promise<SearchParams>;
  unlockedProtected?: boolean;
}) {
  noStore();
  const live = await getLiveSiteBySlug(slug);
  if (!live) notFound();

  if (live.passwordEnabled && !unlockedProtected) {
    notFound();
  }

  const wanted = publicPath(pathSegments);
  const page = live.snapshot.pages.find((item) => item.path === wanted);
  if (!page) notFound();

  const requestHeaders = await headers();
  const query = (await searchParams) ?? {};
  let tenant =
    requestHeaders.get(TENANT_HEADER) === "1" || query[TENANT_QUERY] === "1";
  if (!tenant) {
    const env = getPublicEnv();
    const clientHost = requestHeaders
      .get(CLIENT_HOST_HEADER)
      ?.split(":")[0]
      ?.trim();
    const lookup = clientHost ? resolveHostLookupKey(clientHost, env) : null;
    if (lookup) {
      const resolved = await resolveHost(lookup);
      if (resolved?.slug === live.slug) tenant = true;
    }
  }
  const basePath = tenant ? "" : `/s/${live.slug}`;

  const unlocked =
    unlockedProtected ||
    requestHeaders.get(GATE_UNLOCKED_HEADER) === "1" ||
    !live.passwordEnabled;
  if (unlocked && shouldCountPageView(requestHeaders)) {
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
