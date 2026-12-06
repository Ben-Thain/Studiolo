import { parse } from "tldts";
import type {
  VercelDomainConfig,
  VercelRankedCNAME,
  VercelRankedIPv4,
  VercelVerificationRecord,
} from "@/lib/vercel/domain-codes";

export type DnsRecordRow = {
  type: string;
  name: string;
  value: string;
};

function pickLowestRank<T extends { rank: number }>(
  entries: T[] | undefined,
): T | null {
  if (!entries?.length) return null;
  return [...entries].sort((a, b) => a.rank - b.rank)[0] ?? null;
}

function stripTrailingDot(value: string): string {
  return value.endsWith(".") ? value.slice(0, -1) : value;
}

function firstIpv4(
  value: VercelDomainConfig["recommendedIPv4"],
): string | null {
  const entry = pickLowestRank(value as VercelRankedIPv4[] | undefined);
  return entry?.value?.[0] ?? null;
}

function firstCname(
  value: VercelDomainConfig["recommendedCNAME"],
): string | null {
  const entry = pickLowestRank(value as VercelRankedCNAME[] | undefined);
  if (!entry?.value) return null;
  return stripTrailingDot(entry.value);
}

function recordName(host: string, registrable: string): string {
  if (host === registrable) return "@";
  if (host.endsWith(`.${registrable}`)) {
    return host.slice(0, -(registrable.length + 1));
  }
  return host;
}

export function buildDnsRecords(input: {
  hostname: string;
  alias: string | null;
  config: VercelDomainConfig;
  verified: boolean;
  verification?: VercelVerificationRecord[];
}): DnsRecordRow[] {
  const rows: DnsRecordRow[] = [];
  const parsed = parse(input.hostname, { allowPrivateDomains: true });
  const registrable = parsed.domain ?? input.hostname;
  const ipv4 = firstIpv4(input.config.recommendedIPv4);
  const cname = firstCname(input.config.recommendedCNAME);
  const isApex = input.hostname === registrable;

  if (isApex && ipv4) {
    rows.push({ type: "A", name: "@", value: ipv4 });
  }
  if (input.alias && cname) {
    rows.push({ type: "CNAME", name: "www", value: cname });
  } else if (!isApex && cname) {
    rows.push({
      type: "CNAME",
      name: recordName(input.hostname, registrable),
      value: cname,
    });
  }

  if (!input.verified && input.verification?.length) {
    for (const entry of input.verification) {
      rows.push({
        type: entry.type,
        name: recordName(entry.domain, registrable),
        value: entry.value,
      });
    }
  }

  return rows;
}
