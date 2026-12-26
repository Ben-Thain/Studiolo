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
    deliverableId?: string;
    note?: string;
  } | null;
  const slug = body?.slug?.trim();
  const deliverableId = body?.deliverableId?.trim();
  if (!slug || !deliverableId)
    return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const note = body?.note?.trim() ?? "";
  if (note.length > 1000)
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
  const ctx = loaded;
  if (ctx.link.stage !== "active")
    return NextResponse.json({ error: "wrong_stage" }, { status: 409 });
  if (!(await clientRoomRateLimit(token, "request-changes", 60)))
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data: updated, error } = await admin
    .from("client_room_deliverables")
    .update({
      status: "changes_requested",
      client_note: note || null,
      responded_at: now,
    })
    .eq("id", deliverableId)
    .eq("link_id", ctx.link.id)
    .eq("is_current", true)
    .select("id")
    .maybeSingle();
  if (error)
    return NextResponse.json({ error: "failed" }, { status: 500 });
  if (!updated) {
    return NextResponse.json(
      { error: "deliverable_superseded" },
      { status: 409 },
    );
  }
  return NextResponse.json({ ok: true });
}