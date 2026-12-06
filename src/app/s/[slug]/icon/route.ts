import {
  privateMetaAssetHeaders,
  publishedMetaAssetHeaders,
} from "@/lib/publish/asset-cache";
import { getLiveSiteBySlug } from "@/lib/publish/live-site";
import { GATE_UNLOCKED_HEADER } from "@/lib/publish/tenant-host";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

function letterIcon(letter: string, size: number) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">
  <rect width="32" height="32" fill="#FFFFFF"/>
  <text x="16" y="22" text-anchor="middle" font-family="Inter, sans-serif" font-size="18" font-weight="500" fill="#0A0A0A">${letter}</text>
</svg>`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const live = await getLiveSiteBySlug(slug);
  const url = new URL(request.url);
  const version = url.searchParams.get("v");
  if (!live || !version || version !== live.publishId) {
    return new Response("Not found", { status: 404 });
  }
  const requestHeaders = await headers();
  const cacheHeaders = live.passwordEnabled
    ? privateMetaAssetHeaders()
    : publishedMetaAssetHeaders(live.siteId);
  if (
    live.passwordEnabled &&
    requestHeaders.get(GATE_UNLOCKED_HEADER) !== "1"
  ) {
    return new Response("Not found", {
      status: 404,
      headers: cacheHeaders,
    });
  }
  const sizeParam = Number(url.searchParams.get("size"));
  const size = sizeParam === 180 || sizeParam === 512 ? sizeParam : 32;
  const letter = (live.snapshot.name.trim()[0] || "S")
    .toUpperCase()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;");
  return new Response(letterIcon(letter, size), {
    headers: {
      "Content-Type": "image/svg+xml",
      ...cacheHeaders,
    },
  });
}
