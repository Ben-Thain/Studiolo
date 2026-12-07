import "server-only";

import { Resolver } from "node:dns/promises";
import { readServerEnv } from "@/lib/env.server";

export const NOT_FOUND = "None";

export type DnsLookupResult = {
  a: string | "None";
  cname: string | "None";
};

export type DnsResolver = {
  lookupApex(apex: string): Promise<string | "None">;
  lookupCname(host: string): Promise<string | "None">;
};

function dryRunResolver(): DnsResolver {
  return {
    async lookupApex(host) {
      if (host.includes("wrong-dns-")) return "192.0.2.1";
      return NOT_FOUND;
    },
    async lookupCname(host) {
      if (host.includes("wrong-dns-")) return "elsewhere.example.net";
      return NOT_FOUND;
    },
  };
}

function liveResolver(): DnsResolver {
  const resolver = new Resolver();
  resolver.setServers(["1.1.1.1", "8.8.8.8"]);
  return {
    async lookupApex(host) {
      try {
        const results = await resolver.resolve4(host);
        return results[0] ?? NOT_FOUND;
      } catch {
        return NOT_FOUND;
      }
    },
    async lookupCname(host) {
      try {
        const results = await resolver.resolveCname(host);
        return results[0] ?? NOT_FOUND;
      } catch {
        return NOT_FOUND;
      }
    },
  };
}

export function createDnsResolver(): DnsResolver {
  try {
    if (readServerEnv().DOMAINS_DRY_RUN === "1") return dryRunResolver();
  } catch {}
  if (process.env.DOMAINS_DRY_RUN === "1") return dryRunResolver();
  return liveResolver();
}

export async function lookupRecords(
  hostname: string,
  alias: string | null,
  options?: { resolver?: DnsResolver },
): Promise<DnsLookupResult> {
  const resolver = options?.resolver ?? createDnsResolver();
  const a = await resolver.lookupApex(hostname);
  const cnameTarget = alias ?? hostname;
  const cname =
    alias || hostname.split(".").length > 2
      ? await resolver.lookupCname(cnameTarget)
      : alias
        ? await resolver.lookupCname(alias)
        : NOT_FOUND;
  return { a, cname };
}
