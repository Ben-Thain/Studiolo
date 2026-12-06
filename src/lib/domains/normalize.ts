import { domainToASCII } from "node:url";
import { parse } from "tldts";
import { readPublicEnv } from "@/lib/env";

export type NormalizeDomainResult =
  { ok: true; hostname: string; alias: string | null } | { ok: false };

const IPV4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;

function stripInput(raw: string): string {
  let value = raw.trim().toLowerCase();
  if (value.includes("://")) {
    try {
      value = new URL(value).hostname;
    } catch {
      value = value.replace(/^https?:\/\//, "").split("/")[0] ?? value;
    }
  } else {
    value = value.split("/")[0]?.split("?")[0]?.split("#")[0] ?? value;
  }
  const colon = value.indexOf(":");
  if (colon > -1) value = value.slice(0, colon);
  value = value.replace(/\.+$/, "");
  if (value.startsWith("www.")) value = value.slice(4);
  return value;
}

function labelLengthsOk(host: string): boolean {
  if (host.length > 253) return false;
  return host
    .split(".")
    .every((label) => label.length > 0 && label.length <= 63);
}

function hostBlocked(
  host: string,
  rootDomain: string,
  appHost: string,
): boolean {
  if (IPV4.test(host)) return true;
  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host === "vercel.app" || host.endsWith(".vercel.app")) return true;
  const root = rootDomain.toLowerCase();
  if (host === root || host.endsWith(`.${root}`)) return true;
  const app = appHost.toLowerCase();
  if (host === app || host.endsWith(`.${app}`)) return true;
  return false;
}

export function normalizeDomainInput(
  raw: string,
  options?: { rootDomain?: string; appHost?: string },
): NormalizeDomainResult {
  const ascii = domainToASCII(stripInput(raw));
  const host = ascii || stripInput(raw);
  if (!host || !labelLengthsOk(host)) return { ok: false };
  const parsed = parse(host, { allowPrivateDomains: true });
  if (!parsed.domain || !parsed.isIcann) return { ok: false };
  const registrable = parsed.domain;
  if (host !== registrable && !host.endsWith(`.${registrable}`)) {
    return { ok: false };
  }

  const publicEnv = readPublicEnv();
  let appHost = options?.appHost;
  if (!appHost) {
    try {
      appHost = new URL(publicEnv.NEXT_PUBLIC_APP_URL).host;
    } catch {
      appHost = "localhost:3000";
    }
  }
  const rootDomain = options?.rootDomain ?? publicEnv.NEXT_PUBLIC_ROOT_DOMAIN;
  if (hostBlocked(host, rootDomain, appHost)) return { ok: false };

  const isApex = host === registrable;
  return {
    ok: true,
    hostname: host,
    alias: isApex ? `www.${registrable}` : null,
  };
}
