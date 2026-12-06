import { isAppHost } from "@/lib/auth/routes";
import { getPublicEnv, type PublicEnv } from "@/lib/env";

/** Set on tenant and custom-host rewrites. Never trusted from the client. */
export const TENANT_HEADER = "x-studiolo-tenant";

/** Slug of the live page being rendered. Set by middleware, never from the client. */
export const SLUG_HEADER = "x-studiolo-slug";

/** Link prefix for live nav (`""` on a tenant host, `/s/<slug>` on the app host). */
export const BASE_PATH_HEADER = "x-studiolo-base-path";

/** Incoming Host header preserved across tenant rewrites (middleware only). */
export const CLIENT_HOST_HEADER = "x-studiolo-client-host";

/** Set when a valid gate cookie unlocked a protected render (middleware only). */
export const GATE_UNLOCKED_HEADER = "x-studiolo-gate-unlocked";

/** Set on internal middleware rewrites to the gate page (middleware only). */
export const GATE_REWRITE_HEADER = "x-studiolo-gate";

/**
 * Rewrite query flag. Middleware adds it on a tenant rewrite because the
 * render request does not always keep the request header.
 */
export const TENANT_QUERY = "studioloTenant";

function hostOnly(value: string): string {
  return value.trim().toLowerCase().replace(/\.$/, "").replace(/:\d+$/, "");
}

/**
 * Value passed to resolve_host: slug for wildcard subdomains, else the host.
 */
export function resolveHostLookupKey(
  host: string | null | undefined,
  env: Pick<
    PublicEnv,
    | "NEXT_PUBLIC_APP_URL"
    | "NEXT_PUBLIC_ROOT_DOMAIN"
    | "NEXT_PUBLIC_WILDCARD_READY"
  > = getPublicEnv(),
): string | null {
  if (!host) return null;
  const value = hostOnly(host);
  if (
    isAppHost(host, {
      appUrl: env.NEXT_PUBLIC_APP_URL,
      rootDomain: env.NEXT_PUBLIC_ROOT_DOMAIN,
    })
  ) {
    return null;
  }
  if (env.NEXT_PUBLIC_WILDCARD_READY === "1") {
    const root = hostOnly(env.NEXT_PUBLIC_ROOT_DOMAIN);
    if (value.endsWith(`.${root}`)) {
      const sub = value.slice(0, -(root.length + 1));
      if (sub && !sub.includes(".")) return sub;
    }
  }
  return value;
}

/** Slug from `/s/<slug>/…` on the app host. */
export function slugFromAppPath(pathname: string): string | null {
  const match = pathname.match(/^\/s\/([^/]+)/);
  return match ? match[1] : null;
}
