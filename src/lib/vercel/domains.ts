import "server-only";

import { readServerEnv } from "@/lib/env.server";
import type {
  VercelDomainConfig,
  VercelDomainErrorCode,
  VercelDomainResult,
  VercelProjectDomain,
} from "@/lib/vercel/domain-codes";
import {
  dryRunAddProjectDomain,
  dryRunGetDomainConfig,
  dryRunGetProjectDomain,
  dryRunRemoveProjectDomain,
  dryRunVerifyProjectDomain,
} from "@/lib/vercel/domains-dry-run";

const API_BASE = "https://api.vercel.com";

function isDomainsDryRun(): boolean {
  try {
    return readServerEnv().DOMAINS_DRY_RUN === "1";
  } catch {
    return false;
  }
}

type VercelConfig = {
  token: string;
  projectId: string;
  teamId: string;
};

function vercelConfig(): VercelDomainResult<VercelConfig> {
  try {
    const env = readServerEnv();
    if (!env.VERCEL_TOKEN || !env.VERCEL_PROJECT_ID || !env.VERCEL_TEAM_ID) {
      return { ok: false, code: "not_configured" };
    }
    return {
      ok: true,
      data: {
        token: env.VERCEL_TOKEN,
        projectId: env.VERCEL_PROJECT_ID,
        teamId: env.VERCEL_TEAM_ID,
      },
    };
  } catch {
    return { ok: false, code: "not_configured" };
  }
}

function mapHttpError(status: number): VercelDomainErrorCode {
  if (status === 400) return "invalid";
  if (status === 401) return "not_configured";
  if (status === 409) return "in_use";
  if (status === 429) return "rate_limited";
  if (status === 403) return "forbidden";
  if (status >= 500) return "vercel_unavailable";
  return "vercel_unavailable";
}

async function vercelFetch<T>(
  path: string,
  init: RequestInit,
): Promise<VercelDomainResult<T>> {
  const config = vercelConfig();
  if (!config.ok) return config;
  const { token, teamId } = config.data;
  const separator = path.includes("?") ? "&" : "?";
  const url = `${API_BASE}${path}${separator}teamId=${encodeURIComponent(teamId)}`;
  try {
    const response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    if (response.status === 404 && init.method === "DELETE") {
      return { ok: true, data: undefined as T };
    }
    if (
      response.status === 404 &&
      init.method === "GET" &&
      path.includes("/domains/")
    ) {
      return { ok: false, code: "missing" };
    }
    if (!response.ok) {
      if (response.status === 409) return { ok: false, code: "in_use" };
      const body = await response.text();
      if (/domain_already_in_use/i.test(body)) {
        return { ok: false, code: "in_use" };
      }
      return { ok: false, code: mapHttpError(response.status) };
    }
    if (init.method === "DELETE") {
      return { ok: true, data: undefined as T };
    }
    const json = (await response.json()) as T;
    return { ok: true, data: json };
  } catch {
    return { ok: false, code: "vercel_unavailable" };
  }
}

export async function addProjectDomain(
  name: string,
  options?: { redirect?: string; redirectStatusCode?: number },
): Promise<VercelDomainResult<VercelProjectDomain>> {
  if (isDomainsDryRun()) return dryRunAddProjectDomain(name, options);
  const config = vercelConfig();
  if (!config.ok) return config;
  const body: Record<string, unknown> = { name };
  if (options?.redirect) {
    body.redirect = options.redirect;
    body.redirectStatusCode = options.redirectStatusCode ?? 308;
  }
  return vercelFetch<VercelProjectDomain>(
    `/v10/projects/${config.data.projectId}/domains`,
    { method: "POST", body: JSON.stringify(body) },
  );
}

export async function getProjectDomain(
  name: string,
): Promise<VercelDomainResult<VercelProjectDomain>> {
  if (isDomainsDryRun()) return dryRunGetProjectDomain(name);
  const config = vercelConfig();
  if (!config.ok) return config;
  return vercelFetch<VercelProjectDomain>(
    `/v9/projects/${config.data.projectId}/domains/${encodeURIComponent(name)}`,
    { method: "GET" },
  );
}

export async function verifyProjectDomain(
  name: string,
): Promise<VercelDomainResult<VercelProjectDomain>> {
  if (isDomainsDryRun()) return dryRunVerifyProjectDomain(name);
  const config = vercelConfig();
  if (!config.ok) return config;
  return vercelFetch<VercelProjectDomain>(
    `/v9/projects/${config.data.projectId}/domains/${encodeURIComponent(name)}/verify`,
    { method: "POST", body: JSON.stringify({}) },
  );
}

export async function removeProjectDomain(
  name: string,
): Promise<VercelDomainResult<void>> {
  if (isDomainsDryRun()) return dryRunRemoveProjectDomain(name);
  const config = vercelConfig();
  if (!config.ok) return config;
  return vercelFetch<void>(
    `/v9/projects/${config.data.projectId}/domains/${encodeURIComponent(name)}`,
    { method: "DELETE" },
  );
}

export async function getDomainConfig(
  name: string,
): Promise<VercelDomainResult<VercelDomainConfig>> {
  if (isDomainsDryRun()) return dryRunGetDomainConfig(name);
  const config = vercelConfig();
  if (!config.ok) return config;
  return vercelFetch<VercelDomainConfig>(
    `/v6/domains/${encodeURIComponent(name)}/config`,
    { method: "GET" },
  );
}
