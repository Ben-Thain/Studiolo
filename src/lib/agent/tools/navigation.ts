import "server-only";

import { z } from "zod";
import { listSites } from "@/lib/home/data";
import { listRoomsForSite } from "@/app/(app)/sites/[siteId]/actions/client-rooms";
import type { AgentTool } from "../types";

const VIEWS = [
  "sites",
  "clients",
  "stats",
  "settings",
  "editor",
  "pages",
  "preview",
  "account",
] as const;

export const navigateToTool: AgentTool<{
  view: (typeof VIEWS)[number];
  siteId?: string;
  siteName?: string;
  roomId?: string;
  roomName?: string;
}> = {
  name: "navigate_to",
  description:
    "Navigate to Sites, a site view (clients, stats, settings, editor, preview), a client room, or Account.",
  inputSchema: z
    .object({
      view: z.enum(VIEWS),
      siteId: z.string().uuid().optional(),
      siteName: z.string().max(60).optional(),
      roomId: z.string().uuid().optional(),
      roomName: z.string().max(80).optional(),
    })
    .strict(),
  safety: "reversible_write",
  async execute(ctx, args) {
    if (args.view === "sites") {
      return { ok: true, summary: "Opening Sites.", navigateTo: "/sites" };
    }
    if (args.view === "account") {
      return { ok: true, summary: "Opening Account.", navigateTo: "/account" };
    }

    let siteId = args.siteId ?? ctx.siteId;
    if (!siteId && args.siteName) {
      const sites = await listSites();
      const match = sites.find(
        (site) => site.name.toLowerCase() === args.siteName!.toLowerCase(),
      );
      siteId = match?.id;
    }
    if (!siteId) return { ok: false, summary: "Which site?" };

    if (args.view === "clients") {
      let roomId = args.roomId ?? ctx.roomId;
      if (!roomId && args.roomName) {
        const rooms = await listRoomsForSite(siteId);
        roomId = rooms.find(
          (room) => room.name.toLowerCase() === args.roomName!.toLowerCase(),
        )?.id;
      }
      if (roomId) {
        return {
          ok: true,
          summary: "Opening the client room.",
          navigateTo: `/sites/${siteId}/clients/${roomId}`,
        };
      }
      return {
        ok: true,
        summary: "Opening Clients.",
        navigateTo: `/sites/${siteId}/clients`,
      };
    }

    if (args.view === "editor") {
      return {
        ok: true,
        summary: "Opening the editor.",
        navigateTo: `/sites/${siteId}`,
      };
    }

    if (args.view === "preview") {
      return {
        ok: true,
        summary: "Opening preview.",
        navigateTo: `/sites/${siteId}`,
      };
    }

    return {
      ok: true,
      summary: `Opening ${args.view}.`,
      navigateTo: `/sites/${siteId}/${args.view}`,
    };
  },
};

export const navigationTools = [navigateToTool];
