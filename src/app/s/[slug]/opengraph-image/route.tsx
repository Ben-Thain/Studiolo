import { ImageResponse } from "next/og";
import { publishedMetaAssetHeaders } from "@/lib/publish/asset-cache";
import { getLiveSiteBySlug } from "@/lib/publish/live-site";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const live = await getLiveSiteBySlug(slug);
  const version = new URL(request.url).searchParams.get("v");
  if (!live || !version || version !== live.publishId || live.passwordEnabled) {
    return new Response("Not found", { status: 404 });
  }
  const name = live.snapshot.name || "Studiolo";
  const image = new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#FFFFFF",
        color: "#0A0A0A",
        fontSize: 72,
        fontWeight: 500,
        letterSpacing: "-0.03em",
      }}
    >
      {name}
    </div>,
    { width: 1200, height: 630 },
  );
  for (const [key, value] of Object.entries(
    publishedMetaAssetHeaders(live.siteId),
  )) {
    image.headers.set(key, value);
  }
  return image;
}
