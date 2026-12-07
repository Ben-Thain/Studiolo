import "server-only";

import { buildDnsRecords, type DnsRecordRow } from "@/lib/domains/dns-records";
import { createDnsResolver, NOT_FOUND } from "@/lib/domains/dns-lookup";
import { runDomainPostWrite } from "@/lib/domains/post-write";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  getDomainConfig,
  getProjectDomain,
  verifyProjectDomain,
} from "@/lib/vercel/domains";

import {
  formatExpiryDate as formatExpiryDateShared,
  type WrongRecordRow,
} from "@/lib/domains/check-shared";

export type { WrongRecordRow };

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

function normalizeFound(value: string | typeof NOT_FOUND): string {
  return value === NOT_FOUND
    ? NOT_FOUND
    : value.toLowerCase().replace(/\.$/, "");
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
    return NOT_FOUND;
  }
  return NOT_FOUND;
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
    const found = foundMap.get(key) ?? NOT_FOUND;
    if (found === NOT_FOUND) continue;
    const shouldBe = normalizeShould(row.value);
    if (found !== shouldBe) {
      wrong.push({
        type: row.type,
        name: row.name,
        found,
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

type DomainRowSnapshot = {
  status: string;
  hostname: string;
  alias_hostname: string | null;
  connected_at: string | null;
};

function domainRowChanged(
  before: DomainCheckRow,
  after: DomainRowSnapshot,
): boolean {
  return (
    before.status !== after.status ||
    before.hostname !== after.hostname ||
    before.alias_hostname !== after.alias_hostname ||
    (before.connected_at ?? null) !== (after.connected_at ?? null)
  );
}

async function maybeRunDomainPostWrite(
  siteId: string,
  before: DomainCheckRow,
  after: DomainRowSnapshot,
  label: string,
) {
  if (domainRowChanged(before, after)) {
    await runDomainPostWrite(siteId, label);
  }
}

async function buildFoundMap(
  hostname: string,
  alias: string | null,
  shouldRows: DnsRecordRow[],
): Promise<Map<string, string>> {
  const lookupRows = shouldRows.filter((row) => row.type !== "TXT");
  const entries = await Promise.all(
    lookupRows.map(async (should) => {
      const key = `${should.type}:${should.name}`;
      const value = await lookupFound(hostname, alias, should);
      return [key, value] as const;
    }),
  );
  return new Map(entries);
}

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

  const foundMap = await buildFoundMap(hostname, alias, shouldRows);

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
    const connectedAt = row.connected_at ?? now;
    await admin
      .from("domains")
      .update({
        ...updateBase,
        status: "connected",
        verified_at: now,
        connected_at: connectedAt,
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
    await maybeRunDomainPostWrite(
      siteId,
      row,
      {
        status: "connected",
        hostname,
        alias_hostname: alias,
        connected_at: connectedAt,
      },
      "checkDomain:connected",
    );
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
      await maybeRunDomainPostWrite(
        siteId,
        row,
        {
          status: "error",
          hostname,
          alias_hostname: alias,
          connected_at: row.connected_at,
        },
        "checkDomain:wrong",
      );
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
    await maybeRunDomainPostWrite(
      siteId,
      row,
      {
        status: "pending",
        hostname,
        alias_hostname: alias,
        connected_at: row.connected_at,
      },
      "checkDomain:https-setup",
    );
    return {
      ok: true,
      status: "pending",
      message: "HTTPS is still being set up.",
    };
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
    await maybeRunDomainPostWrite(
      siteId,
      row,
      {
        status: "error",
        hostname,
        alias_hostname: alias,
        connected_at: row.connected_at,
      },
      "checkDomain:wrong",
    );
    return {
      ok: true,
      status: "error",
      wrongRecords: wrong,
      errorCode: "wrong_records",
      errorMessage: "Your records point somewhere else.",
    };
  }

  const txtRow = !verified ? shouldRows.find((r) => r.type === "TXT") : null;
  const pendingMessage = txtRow
    ? `Waiting for the TXT record for ${txtRow.name}.`
    : verified && misconfigured
      ? "HTTPS is still being set up."
      : "Looking up your records.";

  await admin
    .from("domains")
    .update({
      ...updateBase,
      status: "pending",
      error_code: txtRow ? "txt_missing" : null,
      error_message: null,
    })
    .eq("site_id", siteId);
  await maybeRunDomainPostWrite(
    siteId,
    row,
    {
      status: "pending",
      hostname,
      alias_hostname: alias,
      connected_at: row.connected_at,
    },
    "checkDomain:pending",
  );
  return { ok: true, status: "pending", message: pendingMessage };
}

export const formatExpiryDate = formatExpiryDateShared;
