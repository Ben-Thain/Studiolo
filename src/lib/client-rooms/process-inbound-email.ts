import "server-only";

import {
  replyCodeFromRecipient,
  roomReplyAddress,
} from "@/lib/client-rooms/reply-address";
import {
  clampMessageBody,
  htmlToPlainText,
  stripEmailQuote,
} from "@/lib/client-rooms/strip-email-quote";
import { ownerInboxEmail } from "@/lib/email/room-email";
import { createAdminClient } from "@/lib/supabase/admin";

export type InboundEmailInput = {
  to: string[];
  from: string;
  text?: string | null;
  html?: string | null;
  messageId?: string | null;
  inReplyTo?: string | null;
  headers?: Record<string, string | string[]>;
};

function headerValue(
  headers: Record<string, string | string[]> | undefined,
  name: string,
): string | null {
  if (!headers) return null;
  const key = Object.keys(headers).find(
    (k) => k.toLowerCase() === name.toLowerCase(),
  );
  if (!key) return null;
  const v = headers[key];
  return Array.isArray(v) ? (v[0] ?? null) : v;
}

function parseFromAddress(from: string): string {
  const match = from.match(/<([^>]+)>/);
  return (match?.[1] ?? from).trim().toLowerCase();
}

function isAutoReply(headers?: Record<string, string | string[]>): boolean {
  const auto = headerValue(headers, "Auto-Submitted");
  if (auto && auto.toLowerCase() !== "no") return true;
  if (headerValue(headers, "X-Autoreply")) return true;
  const precedence = headerValue(headers, "Precedence")?.toLowerCase();
  if (precedence === "bulk" || precedence === "auto_reply") return true;
  return false;
}

export async function processInboundRoomEmail(
  input: InboundEmailInput,
): Promise<"ignored" | "stored" | "duplicate" | "rate_limited"> {
  if (isAutoReply(input.headers)) return "ignored";

  let replyCode: string | null = null;
  for (const addr of input.to) {
    replyCode = replyCodeFromRecipient(addr);
    if (replyCode) break;
  }
  if (!replyCode) return "ignored";

  const admin = createAdminClient();
  const { data: link } = await admin
    .from("client_links")
    .select("id, site_id, name, client_email, reply_code, project_label")
    .eq("reply_code", replyCode)
    .maybeSingle();
  if (!link) return "ignored";

  const fromEmail = parseFromAddress(input.from);
  const roomAddress = roomReplyAddress(
    link.name,
    link.reply_code,
  ).toLowerCase();
  if (fromEmail === roomAddress) return "ignored";

  const { data: site } = await admin
    .from("sites")
    .select("id, name, owner_id")
    .eq("id", link.site_id)
    .maybeSingle();
  if (!site) return "ignored";

  const { data: allowed } = await admin.rpc("rate_limit_hit", {
    b: `inbound-room:${link.id}`,
    window_seconds: 3600,
    max: 60,
  });
  if (allowed !== true) return "rate_limited";

  const ownerEmail = (await ownerInboxEmail(site.owner_id))?.toLowerCase();
  const clientEmail = link.client_email?.trim().toLowerCase() ?? "";
  const senderIsClient = clientEmail && fromEmail === clientEmail;
  const senderIsPro = ownerEmail && fromEmail === ownerEmail;
  if (!senderIsClient && !senderIsPro) {
    let raw =
      input.text?.trim() || (input.html ? htmlToPlainText(input.html) : "");
    if (!raw.trim()) raw = "(attachment)";
    raw = clampMessageBody(stripEmailQuote(raw));
    const messageId = input.messageId?.trim() || null;
    if (messageId) {
      const { data: dupe } = await admin
        .from("client_room_messages")
        .select("id")
        .eq("email_message_id", messageId)
        .maybeSingle();
      if (dupe) return "duplicate";
    }
    const { error } = await admin.from("client_room_messages").insert({
      link_id: link.id,
      author: "client",
      source: "email",
      body: raw,
      sender_email: fromEmail,
      email_message_id: messageId,
      in_reply_to: input.inReplyTo?.trim() || null,
      verified: false,
      delivery_status: "received",
      read_by_pro_at: null,
    });
    if (error?.code === "23505") return "duplicate";
    return "stored";
  }

  let raw =
    input.text?.trim() || (input.html ? htmlToPlainText(input.html) : "");
  if (!raw.trim()) raw = "(attachment)";
  raw = clampMessageBody(stripEmailQuote(raw));

  const messageId = input.messageId?.trim() || null;
  if (messageId) {
    const { data: dupe } = await admin
      .from("client_room_messages")
      .select("id")
      .eq("email_message_id", messageId)
      .maybeSingle();
    if (dupe) return "duplicate";
  }

  const author = senderIsPro ? "pro" : "client";
  const { error } = await admin.from("client_room_messages").insert({
    link_id: link.id,
    author,
    source: "email",
    body: raw,
    sender_email: fromEmail,
    email_message_id: messageId,
    in_reply_to: input.inReplyTo?.trim() || null,
    verified: true,
    delivery_status: "received",
    read_by_pro_at: author === "client" ? null : new Date().toISOString(),
  });
  if (error?.code === "23505") return "duplicate";
  return "stored";
}
