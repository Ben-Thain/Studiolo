import type { Metadata } from "next";
import {
  LivePublicPage,
  livePublicMetadata,
} from "@/lib/publish/live-public-page";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string; path?: string[] }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const { slug, path } = await params;
  return livePublicMetadata(slug, path, searchParams);
}

export default async function PublicSitePage({ params, searchParams }: Props) {
  const { slug, path } = await params;
  return (
    <LivePublicPage
      slug={slug}
      pathSegments={path}
      searchParams={searchParams}
    />
  );
}
