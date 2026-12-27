import "server-only";

import { z } from "zod";
import {
  addRoomTodo,
  deleteRoomTodo,
  listRoomsForSite,
  loadRoomWorkspace,
  setRoomStage,
  toggleRoomTodo,
  updateRoomPitchFields,
} from "@/app/(app)/sites/[siteId]/actions/client-rooms";
import { createClientLink } from "@/app/(app)/sites/[siteId]/actions/client-links";
import { sendProRoomMessage } from "@/app/(app)/sites/[siteId]/actions/room-messages";
import { listSubmissionRows } from "@/app/(app)/sites/[siteId]/actions/submissions";
import type { AgentTool } from "../types";

function siteOf(ctxSiteId: string | undefined, arg?: string) {
  return arg ?? ctxSiteId ?? null;
}

export const listClientRoomsTool: AgentTool<{ siteId?: string }> = {
  name: "list_client_rooms",
  description: "List client rooms and unread counts for a site.",
  inputSchema: z.object({ siteId: z.string().uuid().optional() }).strict(),
  safety: "read",
  async execute(ctx, args) {
    const siteId = siteOf(ctx.siteId, args.siteId);
    if (!siteId) return { ok: false, summary: "Which site?" };
    const rooms = await listRoomsForSite(siteId);
    return {
      ok: true,
      summary: `${rooms.length} client room${rooms.length === 1 ? "" : "s"}`,
      data: rooms.map((room) => ({
        id: room.id,
        name: room.name,
        stage: room.stage,
        unread: room.unread_count,
        email: room.client_email,
      })),
    };
  },
};

export const getClientRoomTool: AgentTool<{
  siteId?: string;
  linkId?: string;
}> = {
  name: "get_client_room",
  description: "Get a client room's messages, todos, notes, and stage.",
  inputSchema: z
    .object({
      siteId: z.string().uuid().optional(),
      linkId: z.string().uuid().optional(),
    })
    .strict(),
  safety: "read",
  async execute(ctx, args) {
    const siteId = siteOf(ctx.siteId, args.siteId);
    const linkId = args.linkId ?? ctx.roomId;
    if (!siteId || !linkId) return { ok: false, summary: "Which client room?" };
    const room = await loadRoomWorkspace(siteId, linkId);
    if (!room) return { ok: false, summary: "Room not found." };
    return {
      ok: true,
      summary: `${room.link.name} · ${room.link.stage}`,
      data: {
        id: room.link.id,
        name: room.link.name,
        stage: room.link.stage,
        email: room.link.client_email,
        notes: room.link.reference_notes,
        bookingUrl: room.link.booking_url,
        paymentUrl: room.link.stripe_url,
        phone: room.link.phone,
        whatsapp: room.link.whatsapp,
        todos: room.todos,
        messages: room.messages.slice(-12),
      },
    };
  },
};

export const listEnquiriesTool: AgentTool<{ siteId?: string }> = {
  name: "list_enquiries",
  description: "List recent contact-form enquiries for a site.",
  inputSchema: z.object({ siteId: z.string().uuid().optional() }).strict(),
  safety: "read",
  async execute(ctx, args) {
    const siteId = siteOf(ctx.siteId, args.siteId);
    if (!siteId) return { ok: false, summary: "Which site?" };
    const rows = await listSubmissionRows(siteId, 0);
    return {
      ok: true,
      summary: `${rows.length} enquir${rows.length === 1 ? "y" : "ies"}`,
      data: rows.map((row) => ({
        id: row.id,
        name: row.name,
        email: row.email,
        message: row.message,
        unread: !row.read_at,
      })),
    };
  },
};

export const setRoomStageTool: AgentTool<{
  siteId?: string;
  linkId?: string;
  stage: "pitch" | "active" | "done";
}> = {
  name: "set_room_stage",
  description: "Move a client room to Pitch, Active, or Done.",
  inputSchema: z
    .object({
      siteId: z.string().uuid().optional(),
      linkId: z.string().uuid().optional(),
      stage: z.enum(["pitch", "active", "done"]),
    })
    .strict(),
  safety: "reversible_write",
  async execute(ctx, args) {
    const siteId = siteOf(ctx.siteId, args.siteId);
    const linkId = args.linkId ?? ctx.roomId;
    if (!siteId || !linkId) return { ok: false, summary: "Which client room?" };
    const before = await loadRoomWorkspace(siteId, linkId);
    if (!before) return { ok: false, summary: "Room not found." };
    const result = await setRoomStage(siteId, linkId, args.stage);
    if (!result.ok) return { ok: false, summary: "Couldn't update the stage." };
    return {
      ok: true,
      summary: `Moved ${before.link.name} to ${args.stage}.`,
      undo: {
        kind: "room_stage",
        siteId,
        linkId,
        stage: before.link.stage,
      },
    };
  },
};

export const addRoomTodoTool: AgentTool<{
  siteId?: string;
  linkId?: string;
  label: string;
}> = {
  name: "add_room_todo",
  description: "Add a to-do item to a client room.",
  inputSchema: z
    .object({
      siteId: z.string().uuid().optional(),
      linkId: z.string().uuid().optional(),
      label: z.string().min(1).max(140),
    })
    .strict(),
  safety: "reversible_write",
  async execute(ctx, args) {
    const siteId = siteOf(ctx.siteId, args.siteId);
    const linkId = args.linkId ?? ctx.roomId;
    if (!siteId || !linkId) return { ok: false, summary: "Which client room?" };
    const result = await addRoomTodo(siteId, linkId, args.label);
    if (!result.ok) return { ok: false, summary: "Couldn't add that to-do." };
    return {
      ok: true,
      summary: `Added to-do “${args.label}”.`,
      undo: {
        kind: "room_todo_add",
        siteId,
        linkId,
        todoId: result.data.id,
      },
    };
  },
};

export const toggleRoomTodoTool: AgentTool<{
  siteId?: string;
  linkId?: string;
  todoId: string;
  done: boolean;
}> = {
  name: "toggle_room_todo",
  description: "Mark a client-room to-do done or not done.",
  inputSchema: z
    .object({
      siteId: z.string().uuid().optional(),
      linkId: z.string().uuid().optional(),
      todoId: z.string().uuid(),
      done: z.boolean(),
    })
    .strict(),
  safety: "reversible_write",
  async execute(ctx, args) {
    const siteId = siteOf(ctx.siteId, args.siteId);
    const linkId = args.linkId ?? ctx.roomId;
    if (!siteId || !linkId) return { ok: false, summary: "Which client room?" };
    const result = await toggleRoomTodo(siteId, linkId, args.todoId, args.done);
    if (!result.ok) return { ok: false, summary: "Couldn't update that to-do." };
    return {
      ok: true,
      summary: args.done ? "Marked to-do done." : "Reopened to-do.",
      undo: {
        kind: "room_todo_toggle",
        siteId,
        linkId,
        todoId: args.todoId,
        done: !args.done,
      },
    };
  },
};

export const updateRoomNotesTool: AgentTool<{
  siteId?: string;
  linkId?: string;
  notes: string;
}> = {
  name: "update_room_notes",
  description: "Update shared reference notes on a client room.",
  inputSchema: z
    .object({
      siteId: z.string().uuid().optional(),
      linkId: z.string().uuid().optional(),
      notes: z.string().max(4000),
    })
    .strict(),
  safety: "reversible_write",
  async execute(ctx, args) {
    const siteId = siteOf(ctx.siteId, args.siteId);
    const linkId = args.linkId ?? ctx.roomId;
    if (!siteId || !linkId) return { ok: false, summary: "Which client room?" };
    const before = await loadRoomWorkspace(siteId, linkId);
    if (!before) return { ok: false, summary: "Room not found." };
    const result = await updateRoomPitchFields(siteId, linkId, {
      referenceNotes: args.notes,
    });
    if (!result.ok) return { ok: false, summary: "Couldn't update notes." };
    return {
      ok: true,
      summary: "Updated shared notes.",
      undo: {
        kind: "room_notes",
        siteId,
        linkId,
        notes: before.link.reference_notes,
      },
    };
  },
};

export const sendClientReplyTool: AgentTool<{
  siteId?: string;
  linkId?: string;
  body: string;
  clientName?: string;
  clientEmail?: string;
}> = {
  name: "send_client_reply",
  description:
    "Send a two-way email reply to a client. Requires user confirmation. Never send automatically.",
  inputSchema: z
    .object({
      siteId: z.string().uuid().optional(),
      linkId: z.string().uuid().optional(),
      body: z.string().min(1).max(4000),
      clientName: z.string().max(80).optional(),
      clientEmail: z.string().email().optional(),
    })
    .strict(),
  safety: "confirm_required",
  async buildConfirm(ctx, args) {
    const siteId = siteOf(ctx.siteId, args.siteId);
    const linkId = args.linkId ?? ctx.roomId;
    if (!siteId || !linkId) {
      return { ok: false, summary: "Which client should I reply to?" };
    }
    const room = await loadRoomWorkspace(siteId, linkId);
    if (!room) return { ok: false, summary: "Room not found." };
    const email = args.clientEmail ?? room.link.client_email ?? "";
    return {
      ok: true,
      card: {
        tool: "send_client_reply",
        title: `Reply to ${args.clientName ?? room.link.name}`,
        subtitle: email,
        preview: args.body,
        primaryLabel: "Send",
        secondaryLabel: "Edit",
      },
    };
  },
  async execute(_ctx, args) {
    if (!args.siteId || !args.linkId) {
      return { ok: false, summary: "Missing room." };
    }
    const result = await sendProRoomMessage(
      args.siteId,
      args.linkId,
      args.body,
      args.clientEmail,
    );
    if (!result.ok) return { ok: false, summary: "Couldn't send that reply." };
    return { ok: true, summary: "Reply sent." };
  },
};

export const createClientRoomTool: AgentTool<{
  siteId?: string;
  name: string;
  clientEmail?: string;
  note?: string;
}> = {
  name: "create_client_room",
  description:
    "Create a new client room on a live site (Pitch stage). The site must be published.",
  inputSchema: z
    .object({
      siteId: z.string().uuid().optional(),
      name: z.string().min(1).max(60),
      clientEmail: z.string().email().optional(),
      note: z.string().max(140).optional(),
    })
    .strict(),
  safety: "reversible_write",
  async execute(ctx, args) {
    const siteId = siteOf(ctx.siteId, args.siteId);
    if (!siteId) return { ok: false, summary: "Which site?" };
    const result = await createClientLink(siteId, {
      name: args.name,
      clientEmail: args.clientEmail,
      note: args.note,
      showPrices: false,
      services: [],
    });
    if (!result.ok) {
      if (result.code === "publish_required") {
        return { ok: false, summary: "Publish the site before adding client rooms." };
      }
      return { ok: false, summary: "Couldn't create that client room." };
    }
    return {
      ok: true,
      summary: `Created client room for ${args.name}.`,
      data: { linkId: result.data.id, url: result.data.url },
      navigateTo: `/sites/${siteId}/clients/${result.data.id}`,
    };
  },
};

export const deleteRoomTodoTool: AgentTool<{
  siteId?: string;
  linkId?: string;
  todoId: string;
}> = {
  name: "delete_room_todo",
  description: "Remove a to-do item from a client room.",
  inputSchema: z
    .object({
      siteId: z.string().uuid().optional(),
      linkId: z.string().uuid().optional(),
      todoId: z.string().uuid(),
    })
    .strict(),
  safety: "reversible_write",
  async execute(ctx, args) {
    const siteId = siteOf(ctx.siteId, args.siteId);
    const linkId = args.linkId ?? ctx.roomId;
    if (!siteId || !linkId) return { ok: false, summary: "Which client room?" };
    const room = await loadRoomWorkspace(siteId, linkId);
    if (!room) return { ok: false, summary: "Room not found." };
    const existing = room.todos.find((todo) => todo.id === args.todoId);
    if (!existing) return { ok: false, summary: "To-do not found." };
    const result = await deleteRoomTodo(siteId, linkId, args.todoId);
    if (!result.ok) return { ok: false, summary: "Couldn't delete that to-do." };
    return {
      ok: true,
      summary: `Removed to-do “${existing.label}”.`,
      undo: {
        kind: "room_todo_restore",
        siteId,
        linkId,
        label: existing.label,
        done: existing.done,
      },
    };
  },
};

export const updateRoomLinksTool: AgentTool<{
  siteId?: string;
  linkId?: string;
  bookingUrl?: string;
  paymentUrl?: string;
  phone?: string;
  whatsapp?: string;
  clientEmail?: string;
}> = {
  name: "update_room_links",
  description:
    "Update borrowed Cal/Stripe links, phone, WhatsApp, or client email on a client room.",
  inputSchema: z
    .object({
      siteId: z.string().uuid().optional(),
      linkId: z.string().uuid().optional(),
      bookingUrl: z.string().max(500).optional(),
      paymentUrl: z.string().max(500).optional(),
      phone: z.string().max(40).optional(),
      whatsapp: z.string().max(40).optional(),
      clientEmail: z.string().email().optional(),
    })
    .strict(),
  safety: "reversible_write",
  async execute(ctx, args) {
    if (
      args.bookingUrl === undefined &&
      args.paymentUrl === undefined &&
      args.phone === undefined &&
      args.whatsapp === undefined &&
      args.clientEmail === undefined
    ) {
      return { ok: false, summary: "Tell me which links or contact details to update." };
    }
    const siteId = siteOf(ctx.siteId, args.siteId);
    const linkId = args.linkId ?? ctx.roomId;
    if (!siteId || !linkId) return { ok: false, summary: "Which client room?" };
    const room = await loadRoomWorkspace(siteId, linkId);
    if (!room) return { ok: false, summary: "Room not found." };
    const before = {
      bookingUrl: room.link.booking_url,
      paymentUrl: room.link.stripe_url,
      phone: room.link.phone,
      whatsapp: room.link.whatsapp,
      clientEmail: room.link.client_email,
    };
    const result = await updateRoomPitchFields(siteId, linkId, {
      bookingUrl: args.bookingUrl ?? before.bookingUrl,
      paymentUrl: args.paymentUrl ?? before.paymentUrl,
      phone: args.phone ?? before.phone,
      whatsapp: args.whatsapp ?? before.whatsapp,
      clientEmail: args.clientEmail ?? before.clientEmail,
    });
    if (!result.ok) {
      return { ok: false, summary: "Couldn't update those links." };
    }
    return {
      ok: true,
      summary: "Updated client room contact links.",
      undo: { kind: "room_links", siteId, linkId, before },
    };
  },
};

export const clientTools = [
  listClientRoomsTool,
  getClientRoomTool,
  listEnquiriesTool,
  createClientRoomTool,
  setRoomStageTool,
  addRoomTodoTool,
  toggleRoomTodoTool,
  deleteRoomTodoTool,
  updateRoomNotesTool,
  updateRoomLinksTool,
  sendClientReplyTool,
];
