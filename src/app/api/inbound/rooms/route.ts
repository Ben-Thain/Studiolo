import { NextResponse } from "next/server";
import { processInboundRoomEmail } from "@/lib/client-rooms/process-inbound-email";
import { verifyResendInboundWebhook } from "@/lib/email/verify-inbound-webhook";

export const runtime = "nodejs";

type ResendInboundPayload = {
  type?: string;
  data?: {
    from?: string;
    to?: string | string[];
    text?: string | null;
    html?: string | null;
    headers?: Record<string, string | string[]>;
    message_id?: string | null;
    in_reply_to?: string | null;
  };
};

function normaliseToList(to: string | string[] | undefined): string[] {
  if (!to) return [];
  return Array.isArray(to) ? to : [to];
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const verified = verifyResendInboundWebhook(rawBody, {
    svixId: request.headers.get("svix-id"),
    svixTimestamp: request.headers.get("svix-timestamp"),
    svixSignature: request.headers.get("svix-signature"),
  });
  if (!verified) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let payload: ResendInboundPayload;
  try {
    payload = JSON.parse(rawBody) as ResendInboundPayload;
  } catch {
    return NextResponse.json({ ok: true });
  }

  if (payload.type && payload.type !== "email.received") {
    return NextResponse.json({ ok: true });
  }

  const data = payload.data;
  if (!data?.from) {
    return NextResponse.json({ ok: true });
  }

  const messageId =
    data.message_id ??
    (typeof data.headers?.["message-id"] === "string"
      ? data.headers["message-id"]
      : Array.isArray(data.headers?.["message-id"])
        ? data.headers["message-id"][0]
        : null);

  void processInboundRoomEmail({
    to: normaliseToList(data.to),
    from: data.from,
    text: data.text,
    html: data.html,
    messageId,
    inReplyTo: data.in_reply_to ?? null,
    headers: data.headers,
  });

  return NextResponse.json({ ok: true });
}
