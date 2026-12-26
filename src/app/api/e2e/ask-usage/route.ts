import { getUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";

function londonDayIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
  }).format(new Date());
}

/** E2e-only: set today's Ask usage counter for the signed-in user. */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" || process.env.E2E_STACK !== "1") {
    return new Response("Not Found", { status: 404 });
  }
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "auth" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as {
    used?: number;
  } | null;
  if (body?.used === undefined || !Number.isInteger(body.used) || body.used < 0) {
    return Response.json({ error: "used required" }, { status: 400 });
  }
  const admin = createAdminClient();
  const { error } = await admin.from("ask_usage").upsert(
    {
      user_id: user.id,
      day: londonDayIso(),
      used: body.used,
    },
    { onConflict: "user_id,day" },
  );
  if (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
  return Response.json({ ok: true, used: body.used });
}