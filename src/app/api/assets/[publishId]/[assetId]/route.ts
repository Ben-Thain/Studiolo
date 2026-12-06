import { NextResponse } from "next/server";
import { getPublicEnv } from "@/lib/env";
import {
  assetHostMatches,
  blockedAssetHeaders,
  privatePublishedAssetHeaders,
  publishedAssetHeaders,
} from "@/lib/publish/asset-cache";
import {
  readGateCookieFromHeader,
  verifyGateCookieValue,
} from "@/lib/publish/gate-cookie";
import { readGateSecret } from "@/lib/publish/gate-secret";
import { resolveHost } from "@/lib/publish/host-map";
import {
  assetTransformBadRequestHeaders,
  parseAssetTransformParams,
} from "@/lib/publish/asset-transform-params";
import { transformPublishedAsset } from "@/lib/publish/transform-asset";
import { resolveHostLookupKey } from "@/lib/publish/tenant-host";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "site-assets";

function blocked(status: 403 | 404) {
  return NextResponse.json(
    { error: status === 403 ? "Forbidden" : "Not found" },
    { status, headers: blockedAssetHeaders() },
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ publishId: string; assetId: string }> },
) {
  const { publishId, assetId } = await context.params;
  if (
    !/^[0-9a-f-]{36}$/i.test(publishId) ||
    !/^[0-9a-f-]{36}$/i.test(assetId)
  ) {
    return blocked(404);
  }

  const url = new URL(request.url);
  const transformParams = parseAssetTransformParams(url.searchParams);
  if (!transformParams.ok) {
    return NextResponse.json(
      { error: "Bad request" },
      { status: 400, headers: assetTransformBadRequestHeaders() },
    );
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const publish = await admin
    .from("site_publishes")
    .select("site_id")
    .eq("id", publishId)
    .maybeSingle();
  if (publish.error || !publish.data) {
    return blocked(404);
  }

  const lookup = resolveHostLookupKey(
    request.headers.get("host"),
    getPublicEnv(),
  );
  if (lookup) {
    const resolved = await resolveHost(lookup);
    const resolvedSiteId = resolved?.siteId ?? null;
    if (
      !assetHostMatches({
        tenantHost: true,
        resolvedSiteId,
        publishSiteId: publish.data.site_id,
      })
    ) {
      return blocked(404);
    }
  }

  const site = await admin
    .from("sites")
    .select("live_publish_id, password_enabled, gate_version, deleted_at")
    .eq("id", publish.data.site_id)
    .maybeSingle();
  if (
    site.error ||
    !site.data ||
    site.data.deleted_at ||
    site.data.live_publish_id !== publishId
  ) {
    return blocked(404);
  }
  const protectedSite = site.data.password_enabled;
  if (protectedSite) {
    const secret = readGateSecret();
    const cookie = readGateCookieFromHeader(
      request.headers.get("cookie"),
      publish.data.site_id,
    );
    const allowed =
      secret &&
      cookie &&
      (await verifyGateCookieValue(
        cookie,
        publish.data.site_id,
        site.data.gate_version,
        secret,
      ));
    if (!allowed) return blocked(403);
  }

  const prefix = `${publish.data.site_id}/published/${publishId}`;
  const listed = await admin.storage.from(BUCKET).list(prefix, {
    limit: 20,
    search: assetId,
  });
  const match = listed.data?.find((file) => file.name.startsWith(assetId));
  if (!match) {
    return blocked(404);
  }

  const { data, error } = await admin.storage
    .from(BUCKET)
    .download(`${prefix}/${match.name}`);
  if (error || !data) {
    return blocked(404);
  }

  const raw = Buffer.from(await data.arrayBuffer());
  const transformed =
    transformParams.width === null
      ? null
      : await transformPublishedAsset(
          raw,
          transformParams.width,
          transformParams.quality,
          request.headers.get("accept"),
        );

  const siteId = publish.data.site_id;
  const cacheHeaders = protectedSite
    ? privatePublishedAssetHeaders()
    : publishedAssetHeaders(siteId);
  if (transformed) {
    const headers = {
      "Content-Type": transformed.contentType,
      Vary: protectedSite ? "Cookie, Accept" : "Accept",
      ...cacheHeaders,
    };
    return new NextResponse(new Uint8Array(transformed.body), { headers });
  }

  const type = match.name.endsWith(".webp")
    ? "image/webp"
    : match.name.endsWith(".avif")
      ? "image/avif"
      : match.name.endsWith(".png")
        ? "image/png"
        : "image/jpeg";

  return new NextResponse(new Uint8Array(raw), {
    headers: {
      "Content-Type": type,
      ...cacheHeaders,
    },
  });
}
