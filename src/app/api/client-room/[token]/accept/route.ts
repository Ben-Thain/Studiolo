import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  clientRoomRateLimit,
  loadRoomForClientAction,
} from "@/lib/client-rooms/token-auth";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const body = (await request.json().catch(() => null)) as {
    slug?: string;
  } | null;
  const slug = body?.slug?.trim();
  if (!slug) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const ctx = await loadRoomForClientAction(slug, token);
  if (!ctx) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!(await clientRoomRateLimit(token, "accept", 30)))
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { error } = await admin
    .from("client_links")
    .update({ stage: "active", accepted_at: now })
    .eq("id", ctx.link.id)
    .eq("stage", "pitch");
  if (error)
    return NextResponse.json({ error: "failed" }, { status: 500 });
  return NextResponse.json({ ok: true });
}