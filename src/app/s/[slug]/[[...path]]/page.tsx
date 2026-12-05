import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicSiteRenderer } from "@/components/sites/public-site-renderer";
import { canonicalAddress } from "@/lib/addresses";
import { getLiveSiteBySlug } from "@/lib/publish/live-site";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

type Props = {
  params: Promise<{ slug: string; path?: string[] }>;
};

function publicPath(segments: string[] | undefined): string {
  if (!segments?.length) return "/";
  return `/${segments.join("/")}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const live = await getLiveSiteBySlug(slug);
  if (!live) return { title: "Not found" };
  const { snapshot } = live;
  const og = snapshot.seo.ogImage?.url;
  const favicon = snapshot.seo.favicon?.url;
  return {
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
  };
}

export default async function PublicSitePage({ params }: Props) {
  const { slug, path: pathSegments } = await params;
  const live = await getLiveSiteBySlug(slug);
  if (!live) notFound();

  const wanted = publicPath(pathSegments);
  const page =
    live.snapshot.pages.find((item) => item.path === wanted) ??
    live.snapshot.pages.find((item) => item.isHome);
  if (!page) notFound();

  if (live.passwordEnabled) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-6">
        <p className="text-sm text-ink-2">This site is password protected.</p>
      </main>
    );
  }

  try {
    const admin = createAdminClient();
    await admin.rpc("increment_page_views", {
      site: live.siteId,
      d: new Date().toISOString().slice(0, 10),
    });
  } catch {
    /* views are best-effort */
  }

  const address = canonicalAddress(
    { slug: live.slug },
    live.canonicalHost
      ? { hostname: live.canonicalHost, status: "connected" }
      : null,
  );

  return (
    <PublicSiteRenderer
      snapshot={live.snapshot}
      pageId={page.id}
      basePath={`/s/${live.slug}`}
    />
  );
}
