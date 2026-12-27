import "server-only";

import { z } from "zod";
import { getUser } from "@/lib/auth/session";
import { getAgentTool } from "@/lib/agent/registry";
import { openAgentToken } from "@/lib/agent/tokens";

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

  const payload = openAgentToken<{ tool: string; args: unknown }>(
    token,
    "confirm",
    user.id,
  );
  if (!payload) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }

  const tool = getAgentTool(payload.tool);
  if (!tool || tool.safety !== "confirm_required") {
    return Response.json({ error: "invalid" }, { status: 400 });
  }
  const parsed = tool.inputSchema.safeParse(payload.args);
  if (!parsed.success) {
    return Response.json({ error: "invalid" }, { status: 400 });
  }

  const result = await tool.execute(
    { userId: user.id, route: "/" },
    parsed.data,
  );
  return Response.json(result, { headers: { "cache-control": "no-store" } });
}
