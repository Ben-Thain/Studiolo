import "server-only";

import { z } from "zod";
import { getUser } from "@/lib/auth/session";
import { applyAgentUndo } from "@/lib/agent/undo";
import { openAgentToken } from "@/lib/agent/tokens";
import type { AgentUndoPayload } from "@/lib/agent/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ token: z.string().min(10) }).strict();

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "auth" }, { status: 401 });

  let token: string;
  try {
    token = bodySchema.parse(await request.json()).token;
  } catch {
    return Response.json({ error: "badRequest" }, { status: 400 });
  }

  const payload = openAgentToken<AgentUndoPayload>(token, "undo", user.id);
  if (!payload) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  const result = await applyAgentUndo(payload);
  return Response.json(result, { headers: { "cache-control": "no-store" } });
}
