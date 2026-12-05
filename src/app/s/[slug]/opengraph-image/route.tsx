import { ImageResponse } from "next/og";
import { getLiveSiteBySlug } from "@/lib/publish/live-site";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const live = await getLiveSiteBySlug(slug);
  const name = live?.snapshot.name || "Studiolo";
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
  if (live) {
    image.headers.set("Cache-Control", "public, max-age=3600");
    image.headers.set("Vercel-Cache-Tag", `site:${live.siteId}`);
  } else {
    image.headers.set("Cache-Control", "private, no-store");
  }
  return image;
}
