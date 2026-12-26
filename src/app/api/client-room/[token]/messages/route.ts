import { NextResponse } from "next/server";
import { clampMessageBody } from "@/lib/client-rooms/strip-email-quote";
import {
  clientRoomRateLimit,
  loadRoomForClientAction,
} from "@/lib/client-rooms/token-auth";
import { notifyOwnerOfClientMessage } from "@/lib/email/room-email";
import { clientLinkUrl } from "@/lib/client-links/urls";
import { getPublicEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const url = new URL(request.url);
  const slug = url.searchParams.get("slug")?.trim();
  if (!slug)
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const loaded = await loadRoomForClientAction(
    slug,
    token,
    request.headers.get("cookie"),
  );
  if (loaded.kind === "not_found")
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (loaded.kind === "forbidden")
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const admin = createAdminClient();
  const { data } = await admin
    .from("client_room_messages")
    .select("id, author, source, body, created_at")
    .eq("link_id", loaded.link.id)
    .eq("verified", true)
    .order("created_at", { ascending: true });
  return NextResponse.json({ messages: data ?? [] });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const body = (await request.json().catch(() => null)) as {
    slug?: string;
    text?: string;
  } | null;
  if (!body) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const slug = body.slug?.trim();
  const text = body.text?.trim();
  if (!slug || !text) {
    return NextResponse.json({ error: "bad_request" }, { status: 400 });
  }
  const loaded = await loadRoomForClientAction(
    slug,
    token,
    request.headers.get("cookie"),
  );
  if (loaded.kind === "not_found")
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (loaded.kind === "forbidden")
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!(await clientRoomRateLimit(token, "message", 30))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }
  const messageBody = clampMessageBody(text);
  if (!messageBody) {
    return NextResponse.json({ error: "empty" }, { status: 400 });
  }
  const admin = createAdminClient();
  const { data: row, error } = await admin
    .from("client_room_messages")
    .insert({
      link_id: loaded.link.id,
      author: "client",
      source: "page",
      body: messageBody,
      verified: true,
      delivery_status: "received",
      read_by_pro_at: null,
    })
    .select("id")
    .single();
  if (error || !row) {
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }

  const { data: site } = await admin
    .from("sites")
    .select("id, name, slug, owner_id")
    .eq("id", loaded.siteId)
    .maybeSingle();
  const { data: domain } = await admin
    .from("domains")
    .select("hostname")
    .eq("site_id", loaded.siteId)
    .eq("status", "connected")
    .maybeSingle();
  const env = getPublicEnv();
  if (site) {
    const roomUrl = clientLinkUrl({
      slug: site.slug,
      token,
      canonicalHost: domain?.hostname ?? null,
      appOrigin: env.NEXT_PUBLIC_APP_URL,
    });
    const appUrl = env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "";
    const proRoomUrl = `${appUrl}/sites/${site.id}/rooms/${loaded.link.id}`;
    const { data: linkRow } = await admin
      .from("client_links")
      .select("reply_code, name")
      .eq("id", loaded.link.id)
      .maybeSingle();
    await notifyOwnerOfClientMessage({
      ownerId: site.owner_id,
      siteName: site.name,
      clientName: loaded.link.name,
      replyCode: linkRow?.reply_code ?? "",
      roomUrl: proRoomUrl,
      preview: messageBody,
      linkId: loaded.link.id,
    });
    void roomUrl;
  }

  return NextResponse.json({ ok: true });
}