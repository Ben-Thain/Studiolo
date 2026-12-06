import "server-only";

import { buildDnsRecords, type DnsRecordRow } from "@/lib/domains/dns-records";
import { createDnsResolver } from "@/lib/domains/dns-lookup";
import { runDomainPostWrite } from "@/lib/domains/post-write";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getDomainConfig,
  getProjectDomain,
  verifyProjectDomain,
} from "@/lib/vercel/domains";

export type WrongRecordRow = {
  type: string;
  name: string;
  found: string;
  shouldBe: string;
};

export type DomainCheckResult =
  | {
      ok: true;
      status: "pending" | "connected" | "error";
      message?: string;
      wrongRecords?: WrongRecordRow[];
      errorCode?: string | null;
      errorMessage?: string | null;
    }
  | {
      ok: false;
      code: "no_row" | "rate_limited" | "not_configured" | "failed";
    };

function normalizeFound(value: string | "None"): string {
  return value === "None" ? "None" : value.toLowerCase().replace(/\.$/, "");
}

function normalizeShould(value: string): string {
  return value.toLowerCase().replace(/\.$/, "");
}

async function lookupFound(
  hostname: string,
  alias: string | null,
  row: DnsRecordRow,
): Promise<string> {
  const resolver = createDnsResolver();
  if (row.type === "A" && row.name === "@") {
    return normalizeFound(await resolver.lookupApex(hostname));
  }
  if (row.type === "CNAME") {
    const target = alias && row.name === "www" ? alias : hostname;
    return normalizeFound(await resolver.lookupCname(target));
  }
  if (row.type === "TXT") {
    return "None";
  }
  return "None";
}

export async function wrongRecordsForDomain(input: {
  hostname: string;
  alias_hostname: string | null;
  dns_records: DnsRecordRow[] | null;
}): Promise<WrongRecordRow[]> {
  const shouldRows = input.dns_records ?? [];
  const foundMap = new Map<string, string>();
  for (const should of shouldRows) {
    if (should.type === "TXT") continue;
    const key = `${should.type}:${should.name}`;
    foundMap.set(
      key,
      await lookupFound(input.hostname, input.alias_hostname, should),
    );
  }
  return compareRecords(
    shouldRows,
    input.hostname,
    input.alias_hostname,
    foundMap,
  );
}

function compareRecords(
  shouldRows: DnsRecordRow[],
  hostname: string,
  alias: string | null,
  foundMap: Map<string, string>,
): WrongRecordRow[] {
  const wrong: WrongRecordRow[] = [];
  for (const row of shouldRows) {
    if (row.type === "TXT") continue;
    const key = `${row.type}:${row.name}`;
    const found = foundMap.get(key) ?? "None";
    const shouldBe = normalizeShould(row.value);
    if (found !== shouldBe && !(found === "none" && shouldBe)) {
      wrong.push({
        type: row.type,
        name: row.name,
        found: found === "none" ? "None" : found,
        shouldBe: row.value,
      });
    }
  }
  void hostname;
  void alias;
  return wrong;
}

export type DomainCheckRow = {
  hostname: string;
  alias_hostname: string | null;
  status: string;
  dns_records: DnsRecordRow[] | null;
  verification: unknown;
  misconfigured: boolean | null;
  connected_at: string | null;
};

export async function runDomainCheck(
  siteId: string,
  rowInput?: DomainCheckRow | null,
): Promise<DomainCheckResult> {
  const admin = createAdminClient();
  let row = rowInput ?? null;
  if (!row) {
    const { data } = await admin
      .from("domains")
      .select(
        "hostname, alias_hostname, status, dns_records, verification, misconfigured, connected_at",
      )
      .eq("site_id", siteId)
      .maybeSingle();
    row = data as DomainCheckRow | null;
  }

  if (!row) return { ok: false, code: "no_row" };

  const hostname = row.hostname;
  const alias = row.alias_hostname;

  const project = await getProjectDomain(hostname);
  if (!project.ok) {
    if (project.code === "not_configured")
      return { ok: false, code: "not_configured" };
    if (project.code === "rate_limited")
      return { ok: false, code: "rate_limited" };
    if (project.code === "missing") {
      await admin
        .from("domains")
        .update({
          status: "error",
          error_code: "missing",
          error_message:
            "This domain is no longer set up on our side. Remove it and add it again.",
          last_checked_at: new Date().toISOString(),
        })
        .eq("site_id", siteId);
      return {
        ok: true,
        status: "error",
        errorCode: "missing",
        errorMessage:
          "This domain is no longer set up on our side. Remove it and add it again.",
      };
    }
    return { ok: false, code: "failed" };
  }

  let verified = project.data.verified;
  let verification = project.data.verification ?? [];
  if (!verified) {
    const verify = await verifyProjectDomain(hostname);
    if (!verify.ok) {
      if (verify.code === "not_configured")
        return { ok: false, code: "not_configured" };
      if (verify.code === "rate_limited")
        return { ok: false, code: "rate_limited" };
      return { ok: false, code: "failed" };
    }
    verified = verify.data.verified;
    verification = verify.data.verification ?? verification;
  }

  const apexConfig = await getDomainConfig(hostname);
  if (!apexConfig.ok) {
    if (apexConfig.code === "not_configured")
      return { ok: false, code: "not_configured" };
    if (apexConfig.code === "rate_limited")
      return { ok: false, code: "rate_limited" };
    return { ok: false, code: "failed" };
  }
  let aliasMisconfigured = false;
  if (alias) {
    const aliasConfig = await getDomainConfig(alias);
    aliasMisconfigured = aliasConfig.ok ? aliasConfig.data.misconfigured : true;
  }

  const shouldRows = buildDnsRecords({
    hostname,
    alias,
    config: apexConfig.data,
    verified,
    verification,
  });

  const foundMap = new Map<string, string>();
  for (const should of shouldRows) {
    if (should.type === "TXT") continue;
    const key = `${should.type}:${should.name}`;
    foundMap.set(key, await lookupFound(hostname, alias, should));
  }

  const misconfigured =
    apexConfig.data.misconfigured || (alias ? aliasMisconfigured : false);

  const now = new Date().toISOString();
  const updateBase = {
    last_checked_at: now,
    misconfigured,
    verification: verification.length ? verification : null,
    dns_records: shouldRows,
  };

  if (verified && !misconfigured) {
    await admin
      .from("domains")
      .update({
        ...updateBase,
        status: "connected",
        verified_at: now,
        connected_at: row.connected_at ?? now,
        error_code: null,
        error_message: null,
      })
      .eq("site_id", siteId);
    try {
      const { revalidateTag } = await import("next/cache");
      const { getCache } = await import("@vercel/functions");
      const keys = [hostname, alias].filter(Boolean) as string[];
      for (const key of keys) {
        revalidateTag(`host:${key.toLowerCase()}`, { expire: 0 });
        try {
          await getCache().expireTag([`host:${key.toLowerCase()}`]);
        } catch {
          /* local */
        }
      }
    } catch {
      /* optional */
    }
    await runDomainPostWrite(siteId, "checkDomain:connected");
    return { ok: true, status: "connected" };
  }

  if (verified && misconfigured) {
    const wrong = compareRecords(shouldRows, hostname, alias, foundMap);
    if (wrong.length) {
      await admin
        .from("domains")
        .update({
          ...updateBase,
          status: "error",
          error_code: "wrong_records",
          error_message: "Your records point somewhere else.",
        })
        .eq("site_id", siteId);
      await runDomainPostWrite(siteId, "checkDomain:wrong");
      return {
        ok: true,
        status: "error",
        wrongRecords: wrong,
        errorCode: "wrong_records",
        errorMessage: "Your records point somewhere else.",
      };
    }
    await admin
      .from("domains")
      .update({
        ...updateBase,
        status: "pending",
        error_code: null,
        error_message: null,
      })
      .eq("site_id", siteId);
    await runDomainPostWrite(siteId, "checkDomain:https-setup");
    return {
      ok: true,
      status: "pending",
      message: "HTTPS is still being set up.",
    };
  }

  if (!verified) {
    const txtRow = shouldRows.find((r) => r.type === "TXT");
    if (txtRow) {
      await admin
        .from("domains")
        .update({
          ...updateBase,
          status: "error",
          error_code: "txt_missing",
          error_message: `We can't see the TXT record for ${txtRow.name} yet.`,
        })
        .eq("site_id", siteId);
      await runDomainPostWrite(siteId, "checkDomain:txt");
      return {
        ok: true,
        status: "error",
        errorCode: "txt_missing",
        errorMessage: `We can't see the TXT record for ${txtRow.name} yet.`,
      };
    }
  }

  const wrong = compareRecords(shouldRows, hostname, alias, foundMap);
  if (wrong.length) {
    await admin
      .from("domains")
      .update({
        ...updateBase,
        status: "error",
        error_code: "wrong_records",
        error_message: "Your records point somewhere else.",
      })
      .eq("site_id", siteId);
    await runDomainPostWrite(siteId, "checkDomain:wrong");
    return {
      ok: true,
      status: "error",
      wrongRecords: wrong,
      errorCode: "wrong_records",
      errorMessage: "Your records point somewhere else.",
    };
  }

  await admin
    .from("domains")
    .update({
      ...updateBase,
      status: "pending",
      error_code: null,
      error_message: null,
    })
    .eq("site_id", siteId);
  await runDomainPostWrite(siteId, "checkDomain:pending");
  return { ok: true, status: "pending" };
}

export function formatExpiryDate(createdAt: string): string {
  const created = new Date(createdAt);
  const expiry = new Date(created.getTime() + 7 * 24 * 60 * 60 * 1000);
  return expiry.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
