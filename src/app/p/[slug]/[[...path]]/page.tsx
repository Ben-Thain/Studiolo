import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import {
  LivePublicPage,
  livePublicMetadata,
} from "@/lib/publish/live-public-page";
import { GATE_UNLOCKED_HEADER } from "@/lib/publish/tenant-host";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string; path?: string[] }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, path } = await props.params;
  return livePublicMetadata(slug, path, props.searchParams);
}

export default async function ProtectedLivePage(props: Props) {
  const requestHeaders = await headers();
  const query = (await props.searchParams) ?? {};
  if (
    query._unlocked !== "1" &&
    requestHeaders.get(GATE_UNLOCKED_HEADER) !== "1"
  ) {
    notFound();
  }
  const { slug, path } = await props.params;
  return (
    <LivePublicPage
      slug={slug}
      pathSegments={path}
      searchParams={props.searchParams}
      unlockedProtected
    />
  );
}
