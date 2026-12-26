"use server";

import { revalidatePath } from "next/cache";
import { roomReplyAddress } from "@/lib/client-rooms/reply-address";
import { clampMessageBody } from "@/lib/client-rooms/strip-email-quote";
import type { ClientRoomMessageRow } from "@/lib/client-rooms/types";
import {
  newOutboundMessageId,
  notifyOwnerOfClientMessage,
  sendRoomEmailToClient,
} from "@/lib/email/room-email";
import { isResendConfigured } from "@/lib/email/resend-config";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSite } from "@/lib/sites/data";
import { requireUser } from "@/lib/auth/session";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type MessageActionResult<T> =
  { ok: true; data: T } | { ok: false; code: string };

async function ownedRoom(siteId: string, linkId: string) {
  const user = await requireUser();
  if (!UUID.test(siteId) || !UUID.test(linkId)) return null;
  await getSite(siteId);
  const admin = createAdminClient();
  const { data: link } = await admin
    .from("client_links")
    .select("id, site_id, name, client_email, reply_code, token, project_label")
    .eq("id", linkId)
    .eq("site_id", siteId)
    .maybeSingle();
  if (!link) return null;
  const { data: site } = await admin
    .from("sites")
    .select("id, name, slug, owner_id")
    .eq("id", siteId)
    .eq("owner_id", user.id)
    .maybeSingle();
  if (!site) return null;
  return { user, link, site, admin };
}

import { roomUrl } from "@/app/(app)/sites/[siteId]/actions/client-rooms";

export async function listRoomMessages(
  siteId: string,
  linkId: string,
): Promise<ClientRoomMessageRow[]> {
  if (!UUID.test(siteId) || !UUID.test(linkId)) return [];
  await getSite(siteId);
  const admin = createAdminClient();
  const { data } = await admin
    .from("client_room_messages")
    .select("*")
    .eq("link_id", linkId)
    .order("created_at", { ascending: true });
  return (data ?? []) as ClientRoomMessageRow[];
}

export async function markRoomMessagesRead(
  siteId: string,
  linkId: string,
  options?: { revalidate?: boolean },
): Promise<void> {
  const ctx = await ownedRoom(siteId, linkId);
  if (!ctx) return;
  const now = new Date().toISOString();
  await ctx.admin
    .from("client_room_messages")
    .update({ read_by_pro_at: now })
    .eq("link_id", linkId)
    .eq("author", "client")
    .eq("verified", true)
    .is("read_by_pro_at", null);
  await ctx.admin
    .from("client_links")
    .update({ messages_seen_at: now })
    .eq("id", linkId);
  if (options?.revalidate !== false) {
    revalidatePath(`/sites/${siteId}/submissions`);
    revalidatePath(`/sites/${siteId}/rooms/${linkId}`);
  }
}

export async function sendProRoomMessage(
  siteId: string,
  linkId: string,
  bodyRaw: string,
  clientEmailOverride?: string,
): Promise<MessageActionResult<{ emailConfigured: boolean }>> {
  const ctx = await ownedRoom(siteId, linkId);
  if (!ctx) return { ok: false, code: "failed" };
  const body = clampMessageBody(bodyRaw);
  if (!body) return { ok: false, code: "empty" };

  const clientEmail =
    clientEmailOverride?.trim() || ctx.link.client_email?.trim() || "";
  if (!clientEmail) return { ok: false, code: "client_email_required" };
  if (clientEmail !== ctx.link.client_email?.trim()) {
    await ctx.admin
      .from("client_links")
      .update({ client_email: clientEmail })
      .eq("id", linkId);
  }

  const { data: last } = await ctx.admin
    .from("client_room_messages")
    .select("email_message_id")
    .eq("link_id", linkId)
    .not("email_message_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const messageId = newOutboundMessageId();
  const { data: row, error } = await ctx.admin
    .from("client_room_messages")
    .insert({
      link_id: linkId,
      author: "pro",
      source: "app",
      body,
      sender_email: null,
      email_message_id: messageId,
      in_reply_to: last?.email_message_id ?? null,
      verified: true,
      delivery_status: isResendConfigured() ? "failed" : "not_sent",
      read_by_pro_at: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !row) return { ok: false, code: "failed" };

  const url = await roomUrl(siteId, ctx.link.token);
  if (!isResendConfigured()) {
    revalidatePath(`/sites/${siteId}/rooms/${linkId}`);
    return { ok: true, data: { emailConfigured: false } };
  }

  const sent = await sendRoomEmailToClient({
    siteName: ctx.site.name,
    clientName: ctx.link.name,
    clientEmail,
    replyCode: ctx.link.reply_code,
    roomUrl: url,
    body,
    inReplyTo: last?.email_message_id ?? null,
    references: last?.email_message_id ?? null,
  });

  await ctx.admin
    .from("client_room_messages")
    .update({
      delivery_status: sent.ok ? "sent" : "failed",
      email_message_id: sent.messageId,
    })
    .eq("id", row.id);

  revalidatePath(`/sites/${siteId}/rooms/${linkId}`);
  return { ok: true, data: { emailConfigured: true } };
}

export async function retryProRoomMessage(
  siteId: string,
  linkId: string,
  messageId: string,
): Promise<MessageActionResult<null>> {
  const ctx = await ownedRoom(siteId, linkId);
  if (!ctx) return { ok: false, code: "failed" };
  const { data: msg } = await ctx.admin
    .from("client_room_messages")
    .select("*")
    .eq("id", messageId)
    .eq("link_id", linkId)
    .maybeSingle();
  if (!msg || msg.author !== "pro" || msg.delivery_status !== "failed") {
    return { ok: false, code: "not_found" };
  }
  const clientEmail = ctx.link.client_email?.trim();
  if (!clientEmail || !isResendConfigured()) {
    return { ok: false, code: "failed" };
  }
  const url = await roomUrl(siteId, ctx.link.token);
  const sent = await sendRoomEmailToClient({
    siteName: ctx.site.name,
    clientName: ctx.link.name,
    clientEmail,
    replyCode: ctx.link.reply_code,
    roomUrl: url,
    body: msg.body,
    inReplyTo: msg.in_reply_to,
    references: msg.in_reply_to,
  });
  await ctx.admin
    .from("client_room_messages")
    .update({
      delivery_status: sent.ok ? "sent" : "failed",
      email_message_id: sent.messageId,
    })
    .eq("id", messageId);
  revalidatePath(`/sites/${siteId}/rooms/${linkId}`);
  return sent.ok ? { ok: true, data: null } : { ok: false, code: "failed" };
}

export async function acceptUnverifiedMessage(
  siteId: string,
  linkId: string,
  messageId: string,
): Promise<MessageActionResult<null>> {
  const ctx = await ownedRoom(siteId, linkId);
  if (!ctx) return { ok: false, code: "failed" };
  const { error } = await ctx.admin
    .from("client_room_messages")
    .update({ verified: true, read_by_pro_at: null })
    .eq("id", messageId)
    .eq("link_id", linkId)
    .eq("verified", false);
  if (error) return { ok: false, code: "failed" };
  revalidatePath(`/sites/${siteId}/rooms/${linkId}`);
  revalidatePath(`/sites/${siteId}/submissions`);
  return { ok: true, data: null };
}

export async function dismissUnverifiedMessage(
  siteId: string,
  linkId: string,
  messageId: string,
): Promise<MessageActionResult<null>> {
  const ctx = await ownedRoom(siteId, linkId);
  if (!ctx) return { ok: false, code: "failed" };
  await ctx.admin
    .from("client_room_messages")
    .delete()
    .eq("id", messageId)
    .eq("link_id", linkId)
    .eq("verified", false);
  revalidatePath(`/sites/${siteId}/rooms/${linkId}`);
  return { ok: true, data: null };
}

export async function roomMessageStatsForSite(siteId: string) {
  if (!UUID.test(siteId))
    return new Map<string, { unread: number; lastEmailAt: string | null }>();
  const admin = createAdminClient();
  const { data: links } = await admin
    .from("client_links")
    .select("id")
    .eq("site_id", siteId);
  const ids = (links ?? []).map((l) => l.id);
  if (!ids.length) return new Map();
  const { data: rows } = await admin
    .from("client_room_messages")
    .select("link_id, author, source, verified, read_by_pro_at, created_at")
    .in("link_id", ids);
  const map = new Map<string, { unread: number; lastEmailAt: string | null }>();
  for (const id of ids) map.set(id, { unread: 0, lastEmailAt: null });
  for (const row of rows ?? []) {
    const entry = map.get(row.link_id);
    if (!entry) continue;
    if (row.author === "client" && row.verified && !row.read_by_pro_at) {
      entry.unread += 1;
    }
    if (row.author === "client" && row.source === "email") {
      if (!entry.lastEmailAt || row.created_at > entry.lastEmailAt) {
        entry.lastEmailAt = row.created_at;
      }
    }
  }
  return map;
}

export { roomReplyAddress };
