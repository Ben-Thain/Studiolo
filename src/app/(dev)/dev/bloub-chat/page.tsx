import { notFound } from "next/navigation";
import { BloubMobilePreview, type BloubPreviewVariant } from "./preview";

export const dynamic = "force-dynamic";

export default async function DevBloubChatPage({
  searchParams,
}: {
  searchParams: Promise<{ variant?: string }>;
}) {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const { variant: raw } = await searchParams;
  const variant: BloubPreviewVariant =
    raw === "chat" || raw === "customiser" || raw === "dock"
      ? raw
      : "empty";

  return <BloubMobilePreview variant={variant} />;
}