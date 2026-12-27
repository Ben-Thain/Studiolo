import type { z } from "zod";

export type AgentSafety = "read" | "reversible_write" | "confirm_required";

export type AgentBloubState = "idle" | "thinking" | "wink" | "notify";

export type AgentUiContext = {
  route: string;
  siteId?: string;
  siteName?: string;
  pageId?: string;
  roomId?: string;
  roomName?: string;
};

export type AgentRuntimeContext = AgentUiContext & {
  userId: string;
  testingOverride?: boolean;
};

export type AgentConfirmCard = {
  id: string;
  tool: string;
  title: string;
  subtitle: string;
  preview?: string;
  primaryLabel: string;
  secondaryLabel?: string;
  secondaryHref?: string;
  token: string;
};

export type AgentUndoPayload =
  | {
      kind: "draft";
      siteId: string;
      expectedRevision: number;
      inverse: unknown;
    }
  | { kind: "create_site"; siteId: string }
  | {
      kind: "room_stage";
      siteId: string;
      linkId: string;
      stage: "pitch" | "active" | "done";
    }
  | {
      kind: "room_todo_add";
      siteId: string;
      linkId: string;
      todoId: string;
    }
  | {
      kind: "room_todo_toggle";
      siteId: string;
      linkId: string;
      todoId: string;
      done: boolean;
    }
  | {
      kind: "room_notes";
      siteId: string;
      linkId: string;
      notes: string | null;
    }
  | {
      kind: "site_metadata";
      siteId: string;
      before: {
        name: string;
        slug: string;
        seoTitle: string;
        seoDescription: string;
      };
    }
  | {
      kind: "room_todo_restore";
      siteId: string;
      linkId: string;
      label: string;
      done: boolean;
    }
  | {
      kind: "room_links";
      siteId: string;
      linkId: string;
      before: {
        bookingUrl: string | null;
        paymentUrl: string | null;
        phone: string | null;
        whatsapp: string | null;
        clientEmail: string | null;
      };
    };

export type AgentToolResult = {
  ok: boolean;
  summary: string;
  data?: unknown;
  undo?: AgentUndoPayload;
  undoLabel?: string;
  confirm?: Omit<AgentConfirmCard, "id" | "token"> & {
    args: unknown;
  };
  navigateTo?: string;
  usedEditLimit?: boolean;
};

export type AgentTool<T = unknown> = {
  name: string;
  description: string;
  inputSchema: z.ZodType<T>;
  safety: AgentSafety;
  execute: (ctx: AgentRuntimeContext, args: T) => Promise<AgentToolResult>;
  buildConfirm?: (
    ctx: AgentRuntimeContext,
    args: T,
  ) => Promise<
    | {
        ok: true;
        card: Omit<AgentConfirmCard, "id" | "token">;
      }
    | { ok: false; summary: string }
  >;
};

export type AgentSseEvent =
  | { t: "text"; text: string }
  | { t: "tool"; name: string; status: "running" | "done"; summary?: string }
  | { t: "undo"; token: string; label: string }
  | { t: "confirm"; card: AgentConfirmCard }
  | { t: "navigate"; href: string }
  | { t: "limit" }
  | { t: "error"; message: string }
  | { t: "done"; mutated: boolean };

export type AgentChatMessage = {
  role: "user" | "assistant";
  text: string;
};
