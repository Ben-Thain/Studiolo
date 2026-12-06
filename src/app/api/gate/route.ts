import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { sanitizeGateNext } from "@/lib/publish/gate-next";
import {
  gateCookieMaxAgeSeconds,
  gateCookieName,
  signGateCookieValue,
} from "@/lib/publish/gate-cookie";
import { readGateSecret, readIpHashSalt } from "@/lib/publish/gate-secret";
import { privateNoStoreHeaders } from "@/lib/publish/private-response";
import { createAdminClient } from "@/lib/supabase/admin";

type Body = { slug?: string; password?: string; next?: string };

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "0.0.0.0";
}

function rateBucket(ip: string, siteId: string, salt: string): string {
  return createHash("sha256")
    .update(`gate|${ip}|${siteId}|${salt}`)
    .digest("hex");
}

export async function POST(request: Request) {
  const headers = privateNoStoreHeaders();
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return new Response("Bad request", { status: 400, headers });
  }
  const slug = body.slug?.trim();
  const password = (body.password ?? "").trim();
  const next = sanitizeGateNext(body.next);
  if (!slug || !password) {
    return new Response("Bad request", { status: 400, headers });
  }

  const secret = readGateSecret();
  const salt = readIpHashSalt();
  if (!secret || !salt) {
    return new Response("Not found", { status: 404, headers });
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return new Response("Not found", { status: 404, headers });
  }

  const site = await admin
    .from("sites")
    .select("id, slug, password_enabled, password_hash, gate_version")
    .eq("slug", slug)
    .is("deleted_at", null)
    .not("live_publish_id", "is", null)
    .maybeSingle();
  if (
    site.error ||
    !site.data ||
    !site.data.password_enabled ||
    !site.data.password_hash
  ) {
    return new Response("Not found", { status: 404, headers });
  }

  const ip = clientIp(request);
  const bucket = rateBucket(ip, site.data.id, salt);
  const minute = await admin.rpc("rate_limit_hit", {
    b: bucket,
    window_seconds: 60,
    max: 5,
  });
  const hour = await admin.rpc("rate_limit_hit", {
    b: `gate-hour|${site.data.id}`,
    window_seconds: 3600,
    max: 50,
  });
  if (minute.error || hour.error || !minute.data || !hour.data) {
    return new Response("Try again", { status: 429, headers });
  }

  const ok = await bcrypt.compare(password, site.data.password_hash);
  if (!ok) {
    return new Response("Wrong password", { status: 401, headers });
  }

  const exp = Math.floor(Date.now() / 1000) + gateCookieMaxAgeSeconds();
  const value = await signGateCookieValue(
    site.data.id,
    site.data.gate_version,
    exp,
    secret,
  );
  const name = gateCookieName(site.data.id);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const cookie = `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${gateCookieMaxAgeSeconds()}${secure}`;
  return new Response(null, {
    status: 303,
    headers: {
      ...headers,
      Location: next,
      "Set-Cookie": cookie,
    },
  });
}
