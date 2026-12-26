"use server";

import { createHash, randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { clientLinkUrl } from "@/lib/client-links/urls";
import { newClientLinkToken } from "@/lib/client-links/token";
import { newReplyCode } from "@/lib/client-rooms/reply-code";
import { validateClientLinkInput } from "@/lib/client-links/validate";
import {
  normaliseOptionalUrl,
  validateHttpsUrl,
  validatePhoneLink,
} from "@/lib/client-rooms/validate-url";
import type {
  ClientRoomDeliverableRow,
  ClientRoomFileKind,
  ClientRoomFileRow,
  ClientRoomLinkRow,
  ClientRoomMessageRow,
  ClientRoomStage,
  ClientRoomWorkspace,
} from "@/lib/client-rooms/types";
import { parseSiteSnapshot } from "@/lib/publish/parse-snapshot";
import { getPublicEnv } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getSite } from "@/lib/sites/data";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET = "client-room-files";
const FILE_MAX = 26_214_400;

export type RoomActionResult<T> =
  { ok: true; data: T } | { ok: false; code: string };

async function ownedRoomLink(siteId: string, linkId: string) {
  const ctx = await ownedLiveSite(siteId);
  if (!ctx || !UUID.test(linkId)) return null;
  const admin = createAdminClient();
  const { data: link } = await admin
    .from("client_links")
    .select("id")
    .eq("id", linkId)
    .eq("site_id", siteId)
    .maybeSingle();
  if (!link) return null;
  return ctx;
}

async function ownedLiveSite(siteId: string) {
  const user = await requireUser();
  if (!UUID.test(siteId)) return null;
  await getSite(siteId);
  const admin = createAdminClient();
  const { data: site } = await admin
    .from("sites")
    .select("id, slug, live_publish_id, owner_id")
    .eq("id", siteId)
    .eq("owner_id", user.id)
    .is("deleted_at", null)
    .not("live_publish_id", "is", null)
    .maybeSingle();
  if (!site?.live_publish_id) return null;
  const { data: publish } = await admin
    .from("site_publishes")
    .select("snapshot")
    .eq("id", site.live_publish_id)
    .maybeSingle();
  const snapshot = publish?.snapshot
    ? parseSiteSnapshot(publish.snapshot, { slug: site.slug, id: site.id })
    : null;
  if (!snapshot) return null;
  return { user, site, snapshot };
}

export async function roomUrl(siteId: string, token: string) {
  const admin = createAdminClient();
  const { data: site } = await admin
    .from("sites")
    .select("slug")
    .eq("id", siteId)
    .maybeSingle();
  const { data: domain } = await admin
    .from("domains")
    .select("hostname")
    .eq("site_id", siteId)
    .eq("status", "connected")
    .maybeSingle();
  const env = getPublicEnv();
  if (!site) throw new Error("site");
  return clientLinkUrl({
    slug: site.slug,
    token,
    canonicalHost: domain?.hostname ?? null,
    appOrigin: env.NEXT_PUBLIC_APP_URL,
  });
}

function revalidateRoom(siteId: string, linkId: string) {
  revalidatePath(`/sites/${siteId}/submissions`);
  revalidatePath(`/sites/${siteId}/rooms/${linkId}`);
}

export async function countClientsSidebarBadge(
  siteId: string,
): Promise<number> {
  if (!UUID.test(siteId)) return 0;
  await getSite(siteId);
  const admin = createAdminClient();
  const [{ data: submissions }, { data: links }] = await Promise.all([
    admin.from("submissions").select("id").eq("site_id", siteId),
    admin
      .from("client_links")
      .select("id, submission_id")
      .eq("site_id", siteId),
  ]);
  const linkedIds = new Set(
    (links ?? []).map((r) => r.submission_id).filter(Boolean),
  );
  const newEnquiries = (submissions ?? []).filter(
    (s) => !linkedIds.has(s.id),
  ).length;
  const linkIds = (links ?? []).map((l) => l.id);
  if (!linkIds.length) return newEnquiries;
  const { data: unreadRows } = await admin
    .from("client_room_messages")
    .select("link_id")
    .in("link_id", linkIds)
    .eq("author", "client")
    .eq("verified", true)
    .is("read_by_pro_at", null);
  const roomsWithUnread = new Set((unreadRows ?? []).map((r) => r.link_id))
    .size;
  return newEnquiries + roomsWithUnread;
}

export async function listRoomsForSite(siteId: string) {
  if (!UUID.test(siteId)) return [];
  await getSite(siteId);
  const supabase = await createClient();
  const { data } = await supabase
    .from("client_links")
    .select(
      "id, name, token, stage, project_label, client_email, active, submission_id, accepted_at, done_at, created_at, updated_at, opens_count, last_opened_at, note, pinned_label, pinned_element_id, show_prices, hold_text, hold_until, reply_code",
    )
    .eq("site_id", siteId)
    .order("created_at", { ascending: false });
  const rows = data ?? [];
  const { roomMessageStatsForSite } =
    await import("@/app/(app)/sites/[siteId]/actions/room-messages");
  const stats = await roomMessageStatsForSite(siteId);
  const urls = await Promise.all(
    rows.map(async (row) => ({
      ...row,
      url: await roomUrl(siteId, row.token),
      unread_count: stats.get(row.id)?.unread ?? 0,
      last_email_reply_at: stats.get(row.id)?.lastEmailAt ?? null,
    })),
  );
  return urls.map((row) => ({
    ...row,
    stage: row.stage as ClientRoomStage,
  }));
}

export async function loadRoomWorkspace(
  siteId: string,
  linkId: string,
): Promise<ClientRoomWorkspace | null> {
  if (!UUID.test(siteId) || !UUID.test(linkId)) return null;
  await getSite(siteId);
  const supabase = await createClient();
  const { data: link } = await supabase
    .from("client_links")
    .select(
      "id, site_id, token, name, stage, project_label, client_email, proposal_summary, price_text, accepted_at, stripe_url, booking_url, phone, whatsapp, reference_notes, submission_id, done_at, handover_downloaded_at, note, hold_text, hold_until, active, show_prices, services, pinned_label, reply_code",
    )
    .eq("site_id", siteId)
    .eq("id", linkId)
    .maybeSingle();
  if (!link) return null;

  const admin = createAdminClient();
  const [todos, deliverables, files, testimonial, messages] = await Promise.all(
    [
      admin
        .from("client_room_todos")
        .select("*")
        .eq("link_id", linkId)
        .order("position", { ascending: true }),
      admin
        .from("client_room_deliverables")
        .select("*")
        .eq("link_id", linkId)
        .order("created_at", { ascending: false }),
      admin
        .from("client_room_files")
        .select("*")
        .eq("link_id", linkId)
        .order("created_at", { ascending: false }),
      admin
        .from("client_room_testimonials")
        .select("*")
        .eq("link_id", linkId)
        .maybeSingle(),
      admin
        .from("client_room_messages")
        .select("*")
        .eq("link_id", linkId)
        .order("created_at", { ascending: true }),
    ],
  );

  return {
    link: {
      ...link,
      stage: link.stage as ClientRoomStage,
      services: (link.services ?? []) as ClientRoomLinkRow["services"],
    } as ClientRoomLinkRow,
    todos: todos.data ?? [],
    deliverables: (deliverables.data ?? []) as ClientRoomDeliverableRow[],
    files: (files.data ?? []) as ClientRoomFileRow[],
    testimonial: testimonial.data ?? null,
    messages: (messages.data ?? []) as ClientRoomMessageRow[],
    url: await roomUrl(siteId, link.token),
  };
}

export async function turnIntoRoom(
  siteId: string,
  submissionId: string,
): Promise<RoomActionResult<{ linkId: string }>> {
  const ctx = await ownedLiveSite(siteId);
  if (!ctx) return { ok: false, code: "publish_required" };
  if (!UUID.test(submissionId)) return { ok: false, code: "invalid" };

  const admin = createAdminClient();
  const { data: submission } = await admin
    .from("submissions")
    .select("id, name, email")
    .eq("site_id", siteId)
    .eq("id", submissionId)
    .maybeSingle();
  if (!submission) return { ok: false, code: "not_found" };

  const { data: existing } = await admin
    .from("client_links")
    .select("id")
    .eq("site_id", siteId)
    .eq("submission_id", submissionId)
    .maybeSingle();
  if (existing) return { ok: true, data: { linkId: existing.id } };

  const input = {
    name: submission.name.trim().slice(0, 60) || "Client",
    clientEmail: submission.email?.trim(),
  };
  const validated = validateClientLinkInput(input, ctx.snapshot);
  if (!validated.success) return { ok: false, code: "invalid" };
  const data = validated.data;

  const token = newClientLinkToken();
  const reply_code = newReplyCode();
  const { data: row, error } = await admin
    .from("client_links")
    .insert({
      site_id: siteId,
      token,
      reply_code,
      name: data.name,
      client_email: data.clientEmail,
      stage: "pitch",
      submission_id: submissionId,
      active: true,
    })
    .select("id")
    .single();
  if (error || !row) return { ok: false, code: "failed" };
  revalidateRoom(siteId, row.id);
  return { ok: true, data: { linkId: row.id } };
}

export async function setRoomStage(
  siteId: string,
  linkId: string,
  stage: ClientRoomStage,
): Promise<RoomActionResult<null>> {
  const ctx = await ownedLiveSite(siteId);
  if (!ctx) return { ok: false, code: "failed" };
  const admin = createAdminClient();
  const patch =
    stage === "done"
      ? { stage, done_at: new Date().toISOString() }
      : stage === "pitch"
        ? { stage, done_at: null }
        : { stage };
  const { error } = await admin
    .from("client_links")
    .update(patch)
    .eq("id", linkId)
    .eq("site_id", siteId);
  if (error) return { ok: false, code: "failed" };
  revalidateRoom(siteId, linkId);
  return { ok: true, data: null };
}

type PitchFields = {
  proposalSummary?: string | null;
  priceText?: string | null;
  paymentUrl?: string | null;
  bookingUrl?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  referenceNotes?: string | null;
  projectLabel?: string | null;
  clientEmail?: string | null;
};

export async function updateRoomPitchFields(
  siteId: string,
  linkId: string,
  fields: PitchFields,
): Promise<RoomActionResult<null>> {
  const ctx = await ownedLiveSite(siteId);
  if (!ctx) return { ok: false, code: "failed" };
  if (
    !validateHttpsUrl(fields.paymentUrl) ||
    !validateHttpsUrl(fields.bookingUrl) ||
    !validatePhoneLink(fields.phone) ||
    !validatePhoneLink(fields.whatsapp)
  ) {
    return { ok: false, code: "invalid_url" };
  }
  const admin = createAdminClient();
  const { error } = await admin
    .from("client_links")
    .update({
      proposal_summary: fields.proposalSummary?.trim() || null,
      price_text: fields.priceText?.trim() || null,
      stripe_url: normaliseOptionalUrl(fields.paymentUrl),
      booking_url: normaliseOptionalUrl(fields.bookingUrl),
      phone: normaliseOptionalUrl(fields.phone),
      whatsapp: normaliseOptionalUrl(fields.whatsapp),
      reference_notes: fields.referenceNotes?.trim() || null,
      project_label: fields.projectLabel?.trim() || null,
      client_email: fields.clientEmail?.trim() || null,
    })
    .eq("id", linkId)
    .eq("site_id", siteId);
  if (error) return { ok: false, code: "failed" };
  revalidateRoom(siteId, linkId);
  return { ok: true, data: null };
}

export async function addRoomTodo(
  siteId: string,
  linkId: string,
  label: string,
): Promise<RoomActionResult<{ id: string }>> {
  const ctx = await ownedRoomLink(siteId, linkId);
  if (!ctx) return { ok: false, code: "failed" };
  const trimmed = label.trim();
  if (!trimmed || trimmed.length > 140) return { ok: false, code: "invalid" };
  const admin = createAdminClient();
  const { count } = await admin
    .from("client_room_todos")
    .select("id", { count: "exact", head: true })
    .eq("link_id", linkId);
  const { data, error } = await admin
    .from("client_room_todos")
    .insert({
      link_id: linkId,
      label: trimmed,
      position: count ?? 0,
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, code: "failed" };
  revalidateRoom(siteId, linkId);
  return { ok: true, data: { id: data.id } };
}

export async function toggleRoomTodo(
  siteId: string,
  linkId: string,
  todoId: string,
  done: boolean,
): Promise<RoomActionResult<null>> {
  const ctx = await ownedRoomLink(siteId, linkId);
  if (!ctx) return { ok: false, code: "failed" };
  const admin = createAdminClient();
  const { error } = await admin
    .from("client_room_todos")
    .update({
      done,
      done_at: done ? new Date().toISOString() : null,
    })
    .eq("id", todoId)
    .eq("link_id", linkId);
  if (error) return { ok: false, code: "failed" };
  revalidateRoom(siteId, linkId);
  return { ok: true, data: null };
}

export async function deleteRoomTodo(
  siteId: string,
  linkId: string,
  todoId: string,
): Promise<RoomActionResult<null>> {
  const ctx = await ownedRoomLink(siteId, linkId);
  if (!ctx) return { ok: false, code: "failed" };
  const admin = createAdminClient();
  const { error } = await admin
    .from("client_room_todos")
    .delete()
    .eq("id", todoId)
    .eq("link_id", linkId);
  if (error) return { ok: false, code: "failed" };
  revalidateRoom(siteId, linkId);
  return { ok: true, data: null };
}

export async function addRoomDeliverable(
  siteId: string,
  linkId: string,
  title: string,
  note?: string | null,
): Promise<RoomActionResult<{ id: string }>> {
  const ctx = await ownedRoomLink(siteId, linkId);
  if (!ctx) return { ok: false, code: "failed" };
  const trimmed = title.trim();
  if (!trimmed || trimmed.length > 120) return { ok: false, code: "invalid" };
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("client_room_deliverables")
    .insert({
      link_id: linkId,
      title: trimmed,
      note: note?.trim() || null,
      is_current: false,
    })
    .select("id")
    .single();
  if (error || !data) return { ok: false, code: "failed" };
  const { count: currentCount } = await admin
    .from("client_room_deliverables")
    .select("id", { count: "exact", head: true })
    .eq("link_id", linkId)
    .eq("is_current", true);
  if ((currentCount ?? 0) === 0) {
    await admin
      .from("client_room_deliverables")
      .update({ is_current: true, status: "waiting" })
      .eq("id", data.id);
  }
  revalidateRoom(siteId, linkId);
  return { ok: true, data: { id: data.id } };
}

export async function setCurrentDeliverable(
  siteId: string,
  linkId: string,
  deliverableId: string,
): Promise<RoomActionResult<null>> {
  const ctx = await ownedRoomLink(siteId, linkId);
  if (!ctx) return { ok: false, code: "failed" };
  const admin = createAdminClient();
  await admin
    .from("client_room_deliverables")
    .update({ is_current: false })
    .eq("link_id", linkId);
  const { error } = await admin
    .from("client_room_deliverables")
    .update({ is_current: true, status: "waiting", client_note: null })
    .eq("id", deliverableId)
    .eq("link_id", linkId);
  if (error) return { ok: false, code: "failed" };
  revalidateRoom(siteId, linkId);
  return { ok: true, data: null };
}

export async function uploadRoomFile(
  siteId: string,
  linkId: string,
  kind: ClientRoomFileKind,
  file: File,
  deliverableId?: string | null,
): Promise<RoomActionResult<{ id: string }>> {
  const ctx = await ownedRoomLink(siteId, linkId);
  if (!ctx) return { ok: false, code: "failed" };
  if (file.size <= 0 || file.size > FILE_MAX)
    return { ok: false, code: "file_too_large" };
  const admin = createAdminClient();
  const fileId = randomUUID();
  const path = `${siteId}/${linkId}/${kind}/${fileId}-${file.name.replace(/[^\w.-]+/g, "_")}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const { error: uploadError } = await admin.storage
    .from(BUCKET)
    .upload(path, buffer, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });
  if (uploadError) return { ok: false, code: "upload_failed" };
  const { data, error } = await admin
    .from("client_room_files")
    .insert({
      id: fileId,
      link_id: linkId,
      kind,
      deliverable_id: deliverableId ?? null,
      storage_path: path,
      file_name: file.name.slice(0, 200),
      mime: file.type || null,
      size_bytes: file.size,
    })
    .select("id")
    .single();
  if (error || !data) {
    await admin.storage.from(BUCKET).remove([path]);
    return { ok: false, code: "failed" };
  }
  revalidateRoom(siteId, linkId);
  return { ok: true, data: { id: data.id } };
}

export async function deleteRoomFile(
  siteId: string,
  linkId: string,
  fileId: string,
): Promise<RoomActionResult<null>> {
  const ctx = await ownedRoomLink(siteId, linkId);
  if (!ctx) return { ok: false, code: "failed" };
  const admin = createAdminClient();
  const { data: row } = await admin
    .from("client_room_files")
    .select("storage_path")
    .eq("id", fileId)
    .eq("link_id", linkId)
    .maybeSingle();
  if (!row) return { ok: false, code: "not_found" };
  await admin.storage.from(BUCKET).remove([row.storage_path]);
  const { error } = await admin
    .from("client_room_files")
    .delete()
    .eq("id", fileId)
    .eq("link_id", linkId);
  if (error) return { ok: false, code: "failed" };
  revalidateRoom(siteId, linkId);
  return { ok: true, data: null };
}
