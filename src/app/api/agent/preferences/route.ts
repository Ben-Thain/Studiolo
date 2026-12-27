import "server-only";

import { z } from "zod";
import { getUser } from "@/lib/auth/session";
import { normalizeBloubPrefs } from "@/lib/agent/prefs";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z
  .object({
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    shape: z.string().min(1).max(32),
  })
  .strict();

export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "auth" }, { status: 401 });
  return Response.json(
    normalizeBloubPrefs({
      color: user.user_metadata?.bloub_color,
      shape: user.user_metadata?.bloub_shape,
    }),
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "auth" }, { status: 401 });
  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return Response.json({ error: "badRequest" }, { status: 400 });
  }
  const prefs = normalizeBloubPrefs(body);
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    data: {
      bloub_color: prefs.color,
      bloub_shape: prefs.shape,
    },
  });
  if (error) {
    return Response.json({ error: "save" }, { status: 500 });
  }
  return Response.json(prefs, { headers: { "cache-control": "no-store" } });
}
