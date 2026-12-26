import { z } from "zod";
import { readGateSecret, readIpHashSalt } from "@/lib/publish/gate-secret";
import { gateUnlockedForSite } from "@/lib/publish/gate-access";
import {
  clientIpFromRequest,
  isViewBotUserAgent,
  isViewPrefetchRequest,
  viewRateBucket,
} from "@/lib/publish/views-request";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const bodySchema = z.object({
  siteId: z.string().uuid(),
  pageId: z.string().uuid(),
});

function noCountResponse(): Response {
  return new Response(null, { status: 204 });
}

export async function POST(request: Request) {
  if (isViewBotUserAgent(request.headers.get("user-agent"))) {
    return noCountResponse();
  }
  if (isViewPrefetchRequest(request.headers)) {
    return noCountResponse();
  }

  let parsed: z.infer<typeof bodySchema>;
  try {
    const raw = (await request.json()) as unknown;
    const result = bodySchema.safeParse(raw);
    if (!result.success) return noCountResponse();
    parsed = result.data;
  } catch {
    return noCountResponse();
  }

  const admin = createAdminClient();
  const { data: site } = await admin
    .from("sites")
    .select("id, live_publish_id, password_enabled, gate_version, deleted_at")
    .eq("id", parsed.siteId)
    .is("deleted_at", null)
    .maybeSingle();
  if (!site?.live_publish_id) return noCountResponse();

  const { data: page } = await admin
    .from("pages")
    .select("id")
    .eq("id", parsed.pageId)
    .eq("site_id", parsed.siteId)
    .maybeSingle();
  if (!page) return noCountResponse();

  if (site.password_enabled) {
    const secret = readGateSecret();
    if (!secret) return noCountResponse();
    const ok = await gateUnlockedForSite({
      cookieHeader: request.headers.get("cookie"),
      siteId: site.id,
      gateVersion: site.gate_version,
      secret,
    });
    if (!ok) return noCountResponse();
  }

  const salt = readIpHashSalt();
  if (!salt) return noCountResponse();
  const ip = clientIpFromRequest(request);
  const bucket = viewRateBucket(ip, parsed.siteId, salt);
  const { data: allowed } = await admin.rpc("rate_limit_hit", {
    b: bucket,
    window_seconds: 60,
    max: 30,
  });
  if (allowed !== true) return noCountResponse();

  const utcDay = new Date().toISOString().slice(0, 10);
  try {
    await admin.rpc("increment_page_views", { site: parsed.siteId, d: utcDay });
  } catch {
    return noCountResponse();
  }

  return noCountResponse();
}