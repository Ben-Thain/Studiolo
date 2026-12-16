import {
  clientLinkMetadata,
  renderClientLinkPage,
} from "@/lib/client-links/render-page";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = {
  params: Promise<{ slug: string; token: string; path?: string[] }>;
};

export async function generateMetadata({ params }: Props) {
  const { slug, token, path } = await params;
  return clientLinkMetadata(slug, token, path, false);
}

export default async function ClientLinkPage({ params }: Props) {
  const { slug, token, path } = await params;
  return renderClientLinkPage({ slug, token, pathSegments: path });
}
