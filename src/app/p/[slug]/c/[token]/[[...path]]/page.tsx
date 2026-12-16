import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  clientLinkMetadata,
  renderClientLinkPage,
} from "@/lib/client-links/render-page";
import { hasValidGateCookie } from "@/lib/publish/gate-unlock-page";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = {
  params: Promise<{ slug: string; token: string; path?: string[] }>;
};

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, token, path } = await props.params;
  if (!(await hasValidGateCookie(slug))) {
    return { title: "Not found", robots: { index: false, follow: false } };
  }
  return clientLinkMetadata(slug, token, path, true);
}

export default async function ProtectedClientLinkPage(props: Props) {
  const { slug, token, path } = await props.params;
  if (!(await hasValidGateCookie(slug))) notFound();
  return renderClientLinkPage({
    slug,
    token,
    pathSegments: path,
    unlockedProtected: true,
  });
}
