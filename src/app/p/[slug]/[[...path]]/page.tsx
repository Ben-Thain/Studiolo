import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasValidGateCookie } from "@/lib/publish/gate-unlock-page";
import {
  LivePublicPage,
  livePublicMetadata,
} from "@/lib/publish/live-public-page";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string; path?: string[] }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, path } = await props.params;
  if (!(await hasValidGateCookie(slug))) {
    return { title: "Not found", robots: { index: false, follow: false } };
  }
  return livePublicMetadata(slug, path, props.searchParams);
}

export default async function ProtectedLivePage(props: Props) {
  const { slug, path } = await props.params;
  if (!(await hasValidGateCookie(slug))) {
    notFound();
  }
  return (
    <LivePublicPage
      slug={slug}
      pathSegments={path}
      searchParams={props.searchParams}
      unlockedProtected
    />
  );
}
