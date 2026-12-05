import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "site-assets";
const CACHE = "public, max-age=31536000, immutable";

export async function GET(
  _request: Request,
  context: { params: Promise<{ publishId: string; assetId: string }> },
) {
  const { publishId, assetId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(publishId) || !/^[0-9a-f-]{36}$/i.test(assetId)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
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
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const site = await admin
    .from("sites")
    .select("live_publish_id, password_enabled, deleted_at")
    .eq("id", publish.data.site_id)
    .maybeSingle();
  if (
    site.error ||
    !site.data ||
    site.data.deleted_at ||
    site.data.live_publish_id !== publishId
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (site.data.password_enabled) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const prefix = `${publish.data.site_id}/published/${publishId}`;
  const listed = await admin.storage.from(BUCKET).list(prefix, {
    limit: 20,
    search: assetId,
  });
  const match = listed.data?.find((file) => file.name.startsWith(assetId));
  if (!match) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data, error } = await admin.storage
    .from(BUCKET)
    .download(`${prefix}/${match.name}`);
  if (error || !data) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const type =
    match.name.endsWith(".webp")
      ? "image/webp"
      : match.name.endsWith(".avif")
        ? "image/avif"
        : match.name.endsWith(".png")
          ? "image/png"
          : "image/jpeg";

  return new NextResponse(data, {
    headers: {
      "Content-Type": type,
      "Cache-Control": CACHE,
    },
  });
}