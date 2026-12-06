import { NextResponse } from "next/server";
import { runDomainCheck } from "@/lib/domains/check";
import { detachDomain, processDetachments } from "@/lib/domains/detach";
import { getServerEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

function authorised(request: Request): boolean {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return false;
  const token = header.slice("Bearer ".length);
  try {
    return token.length > 0 && token === getServerEnv().CRON_SECRET;
  } catch {
    return false;
  }
}

export async function GET(request: Request) {
  if (!authorised(request)) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }

  const admin = createAdminClient();
  const detach = await processDetachments({ limit: 50 });

  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const { data: stale } = await admin
    .from("domains")
    .select("site_id")
    .eq("status", "pending")
    .is("connected_at", null)
    .lt("created_at", cutoff);

  let expired = 0;
  for (const row of stale ?? []) {
    try {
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
    .limit(40);

  let rechecked = 0;
  for (const row of recheckRows ?? []) {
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

  return NextResponse.json({
    ok: true,
    detach,
    expired,
    rechecked,
  });
}
