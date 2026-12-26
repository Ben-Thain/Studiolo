import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  clientRoomRateLimit,
  loadRoomForClientAction,
} from "@/lib/client-rooms/token-auth";

const SIGNED_TTL = 600;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string; fileId: string }> },
) {
  const { token, fileId } = await params;
  const slug = new URL(request.url).searchParams.get("slug")?.trim();
  if (!slug) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const loaded = await loadRoomForClientAction(
    slug,
    token,
    request.headers.get("cookie"),
  );
  if (loaded.kind === "not_found")
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (loaded.kind === "forbidden")
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const ctx = loaded;
  if (!(await clientRoomRateLimit(token, "file", 120)))
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const admin = createAdminClient();
  const { data: file } = await admin
    .from("client_room_files")
    .select("storage_path, file_name, mime")
    .eq("id", fileId)
    .eq("link_id", ctx.link.id)
    .maybeSingle();
  if (!file) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data: signed, error } = await admin.storage
    .from("client-room-files")
    .createSignedUrl(file.storage_path, SIGNED_TTL);
  if (error || !signed?.signedUrl)
    return NextResponse.json({ error: "failed" }, { status: 500 });

  return NextResponse.redirect(signed.signedUrl, 302);
}