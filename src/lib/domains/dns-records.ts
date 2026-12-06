import { parse } from "tldts";
import type {
  VercelDomainConfig,
  VercelVerificationRecord,
} from "@/lib/vercel/domain-codes";

export type DnsRecordRow = {
  type: string;
  name: string;
  value: string;
};

function firstIpv4(
  value: VercelDomainConfig["recommendedIPv4"],
): string | null {
  if (!value?.length) return null;
  const first = value[0];
  if (typeof first === "string") return first;
  return first?.[0] ?? null;
}

function firstCname(
  value: VercelDomainConfig["recommendedCNAME"],
): string | null {
  if (!value?.length) return null;
  const first = value[0];
  if (typeof first === "string") return first;
  return first?.value ?? null;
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
