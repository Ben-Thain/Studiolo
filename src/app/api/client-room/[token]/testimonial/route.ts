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
    body?: string;
    name?: string;
  } | null;
  const slug = body?.slug?.trim();
  const text = body?.body?.trim();
  const name = body?.name?.trim();
  if (!slug || !text || !name || text.length > 1000 || name.length > 120)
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
  if (ctx.link.stage !== "done")
    return NextResponse.json({ error: "wrong_stage" }, { status: 409 });
  if (!(await clientRoomRateLimit(token, "testimonial", 20)))
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const admin = createAdminClient();
  const { error } = await admin.from("client_room_testimonials").upsert(
    {
      link_id: ctx.link.id,
      body: text,
      name,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "link_id" },
  );
  if (error)
    return NextResponse.json({ error: "failed" }, { status: 500 });
  return NextResponse.json({ ok: true });
}