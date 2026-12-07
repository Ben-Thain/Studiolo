import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runDomainCheck } from "@/lib/domains/check";
import { detachDomain, processDetachments } from "@/lib/domains/detach";
import { getServerEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

const CRON_DEADLINE_MS = 45_000;

function authorised(request: Request): boolean {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return false;
  const token = header.slice("Bearer ".length);
  if (!token.length) return false;
  let secret: string;
  try {
    secret = getServerEnv().CRON_SECRET;
  } catch {
    return false;
  }
  if (!secret.length) return false;
  const digestA = createHash("sha256").update(token).digest();
  const digestB = createHash("sha256").update(secret).digest();
  return timingSafeEqual(digestA, digestB);
}

export async function GET(request: Request) {
  if (!authorised(request)) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }

  const deadline = Date.now() + CRON_DEADLINE_MS;
  const pastDeadline = () => Date.now() >= deadline;
  let partial = false;

  const admin = createAdminClient();

  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: stale } = await admin
    .from("domains")
    .select("site_id")
    .in("status", ["pending", "error"])
    .is("connected_at", null)
    .lt("created_at", cutoff)
    .order("created_at", { ascending: true })
    .limit(25);

  let expired = 0;
  for (const row of stale ?? []) {
    if (pastDeadline()) {
      partial = true;
      break;
    }
    try {
      const { data: fresh } = await admin
        .from("domains")
        .select("connected_at")
        .eq("site_id", row.site_id)
        .maybeSingle();
      if (!fresh || fresh.connected_at) {
        continue;
      }
      await detachDomain(row.site_id, "expired");
      expired += 1;
    } catch (error) {
      console.error("[cron/domains] expire failed", {
        siteId: row.site_id,
        error,
      });
    }
  }

  const { data: recheckRows } = await admin
    .from("domains")
    .select(
      "site_id, hostname, alias_hostname, status, dns_records, verification, misconfigured, connected_at",
    )
    .in("status", ["pending", "error"])
    .order("last_checked_at", { ascending: true, nullsFirst: true })
    .limit(20);

  let rechecked = 0;
  for (const row of recheckRows ?? []) {
    if (pastDeadline()) {
      partial = true;
      break;
    }
    try {
      const result = await runDomainCheck(row.site_id, {
        hostname: row.hostname,
        alias_hostname: row.alias_hostname,
        status: row.status,
        dns_records: (row.dns_records as never) ?? null,
        verification: row.verification,
        misconfigured: row.misconfigured,
        connected_at: row.connected_at,
      });
      if (result.ok) rechecked += 1;
    } catch (error) {
      console.error("[cron/domains] recheck failed", {
        siteId: row.site_id,
        error,
      });
    }
  }

  const detach = await processDetachments({
    limit: 50,
    deadline: pastDeadline() ? Date.now() : deadline,
  });
  if (pastDeadline()) partial = true;

  return NextResponse.json({
    ok: true,
    detach,
    expired,
    rechecked,
    ...(partial ? { partial: true } : {}),
  });
}
