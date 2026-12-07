import type {
  VercelDomainConfig,
  VercelDomainResult,
  VercelProjectDomain,
} from "@/lib/vercel/domain-codes";

export type DomainsDryRunLogEntry = {
  method: string;
  path: string;
  body?: unknown;
};

type DryRunGlobal = {
  __studioloDomainsDryRunLog?: DomainsDryRunLogEntry[];
  __studioloDomainsDryRunVerified?: Set<string>;
  __studioloDomainsDryRunRemoveOnce?: Set<string>;
};

function g(): DryRunGlobal {
  return globalThis as DryRunGlobal;
}

function logStore(): DomainsDryRunLogEntry[] {
  if (!g().__studioloDomainsDryRunLog) g().__studioloDomainsDryRunLog = [];
  return g().__studioloDomainsDryRunLog!;
}

function verifiedSet(): Set<string> {
  if (!g().__studioloDomainsDryRunVerified) {
    g().__studioloDomainsDryRunVerified = new Set();
  }
  return g().__studioloDomainsDryRunVerified!;
}

function removeOnceSet(): Set<string> {
  if (!g().__studioloDomainsDryRunRemoveOnce) {
    g().__studioloDomainsDryRunRemoveOnce = new Set();
  }
  return g().__studioloDomainsDryRunRemoveOnce!;
}

export function getDomainsDryRunLog(): DomainsDryRunLogEntry[] {
  return [...logStore()];
}

export function clearDomainsDryRunLog(): void {
  logStore().length = 0;
  verifiedSet().clear();
  removeOnceSet().clear();
}

function record(method: string, path: string, body?: unknown) {
  logStore().push({ method, path, body });
}

function isConnectHost(name: string): boolean {
  return name.includes("connect-");
}

function isWrongDnsHost(name: string): boolean {
  return name.includes("wrong-dns-");
}

function configFor(name: string): VercelDomainConfig {
  if (isConnectHost(name)) {
    return {
      misconfigured: false,
      recommendedIPv4: [{ rank: 1, value: ["76.76.21.21"] }],
      recommendedCNAME: [{ rank: 1, value: "cname.vercel-dns.com." }],
    };
  }
  return {
    misconfigured: true,
    recommendedIPv4: [{ rank: 1, value: ["76.76.21.21"] }],
    recommendedCNAME: [{ rank: 1, value: "cname.vercel-dns.com." }],
  };
}

export function dryRunAddProjectDomain(
  name: string,
  options?: { redirect?: string; redirectStatusCode?: number },
): VercelDomainResult<VercelProjectDomain> {
  record("POST", `/v10/projects/studiolo/domains`, {
    name,
    ...options,
  });
  if (name.includes("fail-add")) {
    return { ok: false, code: "vercel_unavailable" };
  }
  if (name.includes("in-use")) {
    return { ok: false, code: "in_use" };
  }
  return {
    ok: true,
    data: {
      name,
      verified: false,
      verification: [
        {
          type: "TXT",
          domain: `_vercel.${name}`,
          value: `vc-domain-verify=dry-run-${name}`,
        },
      ],
    },
  };
}

export function dryRunGetProjectDomain(
  name: string,
): VercelDomainResult<VercelProjectDomain> {
  record("GET", `/v9/projects/studiolo/domains/${name}`);
  if (name.includes("missing-")) {
    return { ok: false, code: "missing" };
  }
  const verified =
    verifiedSet().has(name) || isConnectHost(name) || isWrongDnsHost(name);
  return {
    ok: true,
    data: { name, verified, verification: [] },
  };
}

export function dryRunVerifyProjectDomain(
  name: string,
): VercelDomainResult<VercelProjectDomain> {
  record("POST", `/v9/projects/studiolo/domains/${name}/verify`);
  verifiedSet().add(name);
  const verified = isConnectHost(name) || isWrongDnsHost(name);
  return {
    ok: true,
    data: {
      name,
      verified,
      verification: verified
        ? []
        : [
            {
              type: "TXT",
              domain: `_vercel.${name}`,
              value: `vc-domain-verify=dry-run-${name}`,
            },
          ],
    },
  };
}

export function dryRunRemoveProjectDomain(
  name: string,
): VercelDomainResult<void> {
  record("DELETE", `/v9/projects/studiolo/domains/${name}`);
  if (name.includes("fail-remove-once-")) {
    if (!removeOnceSet().has(name)) {
      removeOnceSet().add(name);
      return { ok: false, code: "vercel_unavailable" };
    }
  }
  if (name.includes("fail-remove")) {
    return { ok: false, code: "vercel_unavailable" };
  }
  return { ok: true, data: undefined };
}

export function dryRunGetDomainConfig(
  name: string,
): VercelDomainResult<VercelDomainConfig> {
  record("GET", `/v6/domains/${name}/config`);
  return { ok: true, data: configFor(name) };
}
