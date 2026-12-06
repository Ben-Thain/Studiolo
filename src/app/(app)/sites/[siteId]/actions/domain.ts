"use server";

import { revalidatePath } from "next/cache";
import { parse } from "tldts";
import { buildDnsRecords, type DnsRecordRow } from "@/lib/domains/dns-records";
import { removeProjectDomainOrLog } from "@/lib/domains/vercel-remove-log";
import { normalizeDomainInput } from "@/lib/domains/normalize";
import { invalidateSiteCaches } from "@/lib/sites/hooks";
import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { addProjectDomain, getDomainConfig } from "@/lib/vercel/domains";

export type AddDomainResult =
  | { ok: true; hostname: string; records: DnsRecordRow[] }
  | {
      ok: false;
      code:
        | "invalid"
        | "in_use"
        | "already_has_domain"
        | "not_configured"
        | "failed"
        | "rate_limited";
    };

export type CancelPendingDomainResult =
  { ok: true } | { ok: false; code: "not_pending" | "failed" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function ownedSite(siteId: string) {
  await requireUser();
  if (!UUID.test(siteId)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("sites")
    .select("id, slug")
    .eq("id", siteId)
    .is("deleted_at", null)
    .maybeSingle();
  return data;
}

async function rollbackVercel(siteId: string, names: string[]) {
  for (const name of [...names].reverse()) {
    await removeProjectDomainOrLog(siteId, name);
  }
}

export async function addDomain(
  siteId: string,
  rawInput: string,
): Promise<AddDomainResult> {
  const site = await ownedSite(siteId);
  if (!site) return { ok: false, code: "failed" };

  const normalised = normalizeDomainInput(rawInput);
  if (!normalised.ok) return { ok: false, code: "invalid" };

  const user = await requireUser();
  try {
    const { data: allowed, error } = await createAdminClient().rpc(
      "rate_limit_hit",
      {
        b: `domain-add|${user.id}`,
        window_seconds: 3600,
        max: 10,
      },
    );
    if (error || allowed !== true) return { ok: false, code: "rate_limited" };
  } catch {
    return { ok: false, code: "rate_limited" };
  }

  const admin = createAdminClient();
  const { hostname, alias } = normalised;

  const { data: existingSiteRow } = await admin
    .from("domains")
    .select("hostname, status, dns_records")
    .eq("site_id", siteId)
    .maybeSingle();

  if (existingSiteRow) {
    if (existingSiteRow.hostname !== hostname) {
      return { ok: false, code: "already_has_domain" };
    }
    return {
      ok: true,
      hostname,
      records: (existingSiteRow.dns_records as DnsRecordRow[] | null) ?? [],
    };
  }

  const hostKeys = [hostname, alias].filter(Boolean) as string[];
  for (const key of hostKeys) {
    const { data: taken } = await admin
      .from("domains")
      .select("id")
      .or(`hostname.eq.${key},alias_hostname.eq.${key}`)
      .limit(1)
      .maybeSingle();
    if (taken) return { ok: false, code: "in_use" };
  }

  const added: string[] = [];
  const apex = await addProjectDomain(hostname);
  if (!apex.ok) {
    if (apex.code === "not_configured")
      return { ok: false, code: "not_configured" };
    if (apex.code === "in_use") return { ok: false, code: "in_use" };
    if (apex.code === "rate_limited")
      return { ok: false, code: "rate_limited" };
    if (apex.code === "invalid") return { ok: false, code: "invalid" };
    return { ok: false, code: "failed" };
  }
  added.push(hostname);

  if (alias) {
    const aliasResult = await addProjectDomain(alias, {
      redirect: hostname,
      redirectStatusCode: 308,
    });
    if (!aliasResult.ok) {
      await rollbackVercel(siteId, added);
      if (aliasResult.code === "in_use") return { ok: false, code: "in_use" };
      if (aliasResult.code === "not_configured") {
        return { ok: false, code: "not_configured" };
      }
      if (aliasResult.code === "rate_limited") {
        return { ok: false, code: "rate_limited" };
      }
      return { ok: false, code: "failed" };
    }
    added.push(alias);
  }

  const config = await getDomainConfig(hostname);
  if (!config.ok) {
    await rollbackVercel(siteId, added);
    return { ok: false, code: "failed" };
  }

  const records = buildDnsRecords({
    hostname,
    alias,
    config: config.data,
    verified: apex.data.verified,
    verification: apex.data.verification,
  });

  const registrable =
    parse(hostname, { allowPrivateDomains: true }).domain ?? hostname;
  const isApex = hostname === registrable;
  const hasA = records.some((r) => r.type === "A");
  const hasCname = records.some((r) => r.type === "CNAME");
  if ((isApex && !hasA) || ((alias || !isApex) && !hasCname)) {
    await rollbackVercel(siteId, added);
    return { ok: false, code: "failed" };
  }

  const insert = await admin.from("domains").insert({
    site_id: siteId,
    hostname,
    alias_hostname: alias,
    status: "pending",
    verification: apex.data.verification ?? null,
    dns_records: records,
    misconfigured: config.data.misconfigured ?? true,
  });
  if (insert.error) {
    await rollbackVercel(siteId, added);
    if (insert.error.code === "23505" || insert.error.code === "ST009") {
      return { ok: false, code: "in_use" };
    }
    return { ok: false, code: "failed" };
  }

  await invalidateSiteCaches(siteId);
  revalidatePath(`/sites/${siteId}/settings`);
  revalidatePath(`/sites/${siteId}/settings/domain`);
  return { ok: true, hostname, records };
}

export async function cancelPendingDomain(
  siteId: string,
): Promise<CancelPendingDomainResult> {
  const site = await ownedSite(siteId);
  if (!site) return { ok: false, code: "failed" };

  const admin = createAdminClient();
  const { data: row } = await admin
    .from("domains")
    .select("hostname, alias_hostname, status")
    .eq("site_id", siteId)
    .maybeSingle();
  if (!row || row.status !== "pending") {
    return { ok: false, code: "not_pending" };
  }

  if (row.alias_hostname) {
    await removeProjectDomainOrLog(siteId, row.alias_hostname);
  }
  await removeProjectDomainOrLog(siteId, row.hostname);

  const del = await admin.from("domains").delete().eq("site_id", siteId);
  if (del.error) return { ok: false, code: "failed" };

  await invalidateSiteCaches(siteId);
  revalidatePath(`/sites/${siteId}/settings`);
  revalidatePath(`/sites/${siteId}/settings/domain`);
  return { ok: true };
}
