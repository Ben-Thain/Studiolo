import { NextResponse } from "next/server";
import { processInboundRoomEmail } from "@/lib/client-rooms/process-inbound-email";
import { fetchResendReceivingEmail } from "@/lib/email/fetch-resend-receiving";
import { verifyResendInboundWebhook } from "@/lib/email/verify-inbound-webhook";

export const runtime = "nodejs";

type ResendInboundPayload = {
  type?: string;
  data?: {
    from?: string;
    to?: string | string[];
    text?: string | null;
    html?: string | null;
    email_id?: string;
    headers?: Record<string, string | string[]>;
    message_id?: string | null;
    in_reply_to?: string | null;
  };
};

function normaliseToList(to: string | string[] | undefined): string[] {
  if (!to) return [];
  return Array.isArray(to) ? to : [to];
}

function messageIdFromHeaders(
  headers: Record<string, string | string[]> | undefined,
): string | null {
  if (!headers) return null;
  const raw = headers["message-id"] ?? headers["Message-ID"];
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw)) return raw[0] ?? null;
  return null;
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

  let text = data.text;
  let html = data.html;
  let headers = data.headers;
  let messageId = data.message_id ?? messageIdFromHeaders(headers);

  if (!text?.trim() && !html?.trim() && data.email_id?.trim()) {
    const fetched = await fetchResendReceivingEmail(data.email_id);
    if (fetched) {
      text = text ?? fetched.text;
      html = html ?? fetched.html;
      headers = headers ?? fetched.headers;
      messageId = messageId ?? fetched.message_id ?? null;
    }
  }

  try {
    await processInboundRoomEmail({
      to: normaliseToList(data.to),
      from: data.from,
      text,
      html,
      messageId,
      inReplyTo: data.in_reply_to ?? null,
      headers,
    });
  } catch (err) {
    console.error("inbound room email failed", (err as Error).name);
  }

  return NextResponse.json({ ok: true });
}