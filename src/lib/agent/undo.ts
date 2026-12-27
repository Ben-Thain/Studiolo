import "server-only";

import { restoreSite, deleteSite } from "@/app/(app)/sites/actions";
import { saveSiteSettings } from "@/app/(app)/sites/[siteId]/actions/settings";
import {
  addRoomTodo,
  setRoomStage,
  toggleRoomTodo,
  updateRoomPitchFields,
} from "@/app/(app)/sites/[siteId]/actions/client-rooms";
import { createClient } from "@/lib/supabase/server";
import { draftChangesSchema } from "@/editor/schema";
import { saveSiteDraft } from "@/lib/editor/save";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AgentUndoPayload } from "./types";

export async function applyAgentUndo(
  payload: AgentUndoPayload,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (payload.kind === "draft") {
    const inverse = draftChangesSchema.parse(payload.inverse);
    const saved = await saveSiteDraft({
      siteId: payload.siteId,
      expectedRevision: payload.expectedRevision,
      changes: inverse,
    });
    if (!saved.ok) return { ok: false, message: "Couldn't undo that edit." };
    return { ok: true };
  }
  if (payload.kind === "create_site") {
    const result = await deleteSite(payload.siteId);
    if (!result.ok) return { ok: false, message: "Couldn't undo the new site." };
    return { ok: true };
  }
  if (payload.kind === "room_stage") {
    const result = await setRoomStage(
      payload.siteId,
      payload.linkId,
      payload.stage,
    );
    if (!result.ok) return { ok: false, message: "Couldn't undo the stage." };
    return { ok: true };
  }
  if (payload.kind === "room_todo_add") {
    const admin = createAdminClient();
    const { error } = await admin
      .from("client_room_todos")
      .delete()
      .eq("id", payload.todoId)
      .eq("link_id", payload.linkId);
    if (error) return { ok: false, message: "Couldn't undo the to-do." };
    return { ok: true };
  }
  if (payload.kind === "room_todo_toggle") {
    const result = await toggleRoomTodo(
      payload.siteId,
      payload.linkId,
      payload.todoId,
      payload.done,
    );
    if (!result.ok) return { ok: false, message: "Couldn't undo the to-do." };
    return { ok: true };
  }
  if (payload.kind === "room_notes") {
    const result = await updateRoomPitchFields(payload.siteId, payload.linkId, {
      referenceNotes: payload.notes,
    });
    if (!result.ok) return { ok: false, message: "Couldn't undo the notes." };
    return { ok: true };
  }
  if (payload.kind === "site_metadata") {
    const supabase = await createClient();
    const { data: row } = await supabase
      .from("sites")
      .select("og_asset_id, favicon_asset_id")
      .eq("id", payload.siteId)
      .maybeSingle();
    const result = await saveSiteSettings({
      siteId: payload.siteId,
      name: payload.before.name,
      slug: payload.before.slug,
      seoTitle: payload.before.seoTitle,
      seoDescription: payload.before.seoDescription,
      ogAssetId: row?.og_asset_id ?? null,
      faviconAssetId: row?.favicon_asset_id ?? null,
    });
    if (!result.ok) return { ok: false, message: "Couldn't undo settings." };
    return { ok: true };
  }
  if (payload.kind === "room_todo_restore") {
    const added = await addRoomTodo(
      payload.siteId,
      payload.linkId,
      payload.label,
    );
    if (!added.ok) return { ok: false, message: "Couldn't restore the to-do." };
    if (payload.done) {
      await toggleRoomTodo(
        payload.siteId,
        payload.linkId,
        added.data.id,
        true,
      );
    }
    return { ok: true };
  }
  if (payload.kind === "room_links") {
    const result = await updateRoomPitchFields(payload.siteId, payload.linkId, {
      bookingUrl: payload.before.bookingUrl,
      paymentUrl: payload.before.paymentUrl,
      phone: payload.before.phone,
      whatsapp: payload.before.whatsapp,
      clientEmail: payload.before.clientEmail,
    });
    if (!result.ok) return { ok: false, message: "Couldn't undo link changes." };
    return { ok: true };
  }
  return { ok: false, message: "Unknown undo." };
}

export { restoreSite };
