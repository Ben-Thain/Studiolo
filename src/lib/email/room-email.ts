import "server-only";

import { randomUUID } from "crypto";
import {
  replyDomain,
  roomReplyAddress,
} from "@/lib/client-rooms/reply-address";
import { sendResendEmail } from "@/lib/email/resend";
import { createAdminClient } from "@/lib/supabase/admin";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export async function ownerInboxEmail(ownerId: string): Promise<string | null> {
  const admin = createAdminClient();
  const profile = await admin
    .from("profiles")
    .select("notification_email")
    .eq("id", ownerId)
    .maybeSingle();
  let to = profile.data?.notification_email?.trim();
  if (!to) {
    const user = await admin.auth.admin.getUserById(ownerId);
    to = user.data.user?.email?.trim() ?? "";
  }
  return to || null;
}

function outboundFromAddress(siteName: string): string | null {
  const resendFrom = process.env.RESEND_FROM?.trim();
  const safeName = siteName.replace(/"/g, "'").trim() || "Studio";
  if (resendFrom) {
    const email = resendFrom.match(/<([^>]+)>/)?.[1] ?? resendFrom;
    return `"${safeName} via Studiolo" <${email}>`;
  }
  const domain = replyDomain();
  return `"${safeName} via Studiolo" <rooms@${domain}>`;
}

export function newOutboundMessageId(): string {
  return `<${randomUUID()}@${replyDomain()}>`;
}

export async function sendRoomEmailToClient(input: {
  siteName: string;
  clientName: string;
  clientEmail: string;
  replyCode: string;
  roomUrl: string;
  body: string;
  inReplyTo: string | null;
  references: string | null;
}): Promise<{ ok: boolean; messageId: string }> {
  const from = outboundFromAddress(input.siteName);
  if (!from || !process.env.RESEND_API_KEY?.trim()) {
    return { ok: false, messageId: newOutboundMessageId() };
  }
  const replyTo = roomReplyAddress(input.clientName, input.replyCode);
  const subject = `${input.siteName} · ${input.clientName}`;
  const footer = `\n\n—\nReply to this email or open your project page: ${input.roomUrl}`;
  const text = `${input.body.trim()}${footer}`;
  const html = `<p>${escapeHtml(input.body.trim()).replace(/\n/g, "<br>")}</p><p style="color:#666;font-size:13px;">Reply to this email or <a href="${escapeHtml(input.roomUrl)}">open your project page</a>.</p>`;
  const messageId = newOutboundMessageId();
  const headers: Record<string, string> = { "Message-ID": messageId };
  if (input.inReplyTo) {
    headers["In-Reply-To"] = input.inReplyTo;
    headers.References = input.references ?? input.inReplyTo;
  }
  const result = await sendResendEmail({
    from,
    to: input.clientEmail,
    subject,
    text,
    html,
    replyTo,
    headers,
  });
  return {
    ok: result.ok,
    messageId:
      result.ok && result.messageId ? `<${result.messageId}>` : messageId,
  };
}

export async function notifyOwnerOfClientMessage(input: {
  ownerId: string;
  siteName: string;
  clientName: string;
  replyCode: string;
  roomUrl: string;
  preview: string;
  linkId: string;
}): Promise<void> {
  const to = await ownerInboxEmail(input.ownerId);
  if (!to || !process.env.RESEND_API_KEY?.trim()) return;
  const admin = createAdminClient();
  const bucket = `room-notify:${input.linkId}`;
  const { data: allowed } = await admin.rpc("rate_limit_hit", {
    b: bucket,
    window_seconds: 600,
    max: 1,
  });
  if (allowed !== true) return;

  const from = process.env.RESEND_FROM?.trim();
  if (!from) return;
  const replyTo = roomReplyAddress(input.clientName, input.replyCode);
  const preview = input.preview.trim().slice(0, 280);
  const text = [
    `${input.clientName} sent a message in their client room.`,
    "",
    preview,
    "",
    input.roomUrl,
  ].join("\n");
  const html = `<p><strong>${escapeHtml(input.clientName)}</strong> sent a message in their client room.</p><p>${escapeHtml(preview).replace(/\n/g, "<br>")}</p><p><a href="${escapeHtml(input.roomUrl)}">Open room</a></p>`;
  await sendResendEmail({
    from,
    to,
    subject: `New message · ${input.clientName} · ${input.siteName}`,
    text,
    html,
    replyTo,
  });
}
