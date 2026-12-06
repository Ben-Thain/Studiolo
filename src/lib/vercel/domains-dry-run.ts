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
};

function logStore(): DomainsDryRunLogEntry[] {
  const g = globalThis as DryRunGlobal;
  if (!g.__studioloDomainsDryRunLog) g.__studioloDomainsDryRunLog = [];
  return g.__studioloDomainsDryRunLog;
}

export function getDomainsDryRunLog(): DomainsDryRunLogEntry[] {
  return [...logStore()];
}

export function clearDomainsDryRunLog(): void {
  logStore().length = 0;
}

function record(method: string, path: string, body?: unknown) {
  logStore().push({ method, path, body });
}

function configFor(): VercelDomainConfig {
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
  return {
    ok: true,
    data: { name, verified: false, verification: [] },
  };
}

export function dryRunVerifyProjectDomain(
  name: string,
): VercelDomainResult<VercelProjectDomain> {
  record("POST", `/v9/projects/studiolo/domains/${name}/verify`);
  return {
    ok: true,
    data: { name, verified: false, verification: [] },
  };
}

export function dryRunRemoveProjectDomain(
  name: string,
): VercelDomainResult<void> {
  record("DELETE", `/v9/projects/studiolo/domains/${name}`);
  if (name.includes("fail-remove")) {
    return { ok: false, code: "vercel_unavailable" };
  }
  return { ok: true, data: undefined };
}

export function dryRunGetDomainConfig(
  name: string,
): VercelDomainResult<VercelDomainConfig> {
  record("GET", `/v6/domains/${name}/config`);
  return { ok: true, data: configFor() };
}
