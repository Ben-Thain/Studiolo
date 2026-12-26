import { getCache } from "@vercel/functions";
import { resolveSiteGate } from "@/lib/publish/gate-state";
import { resolveHostInMiddleware } from "@/lib/publish/middleware-resolve";
import type { ResolvedHost } from "@/lib/publish/types";

const POSITIVE_TTL = 300;
const NEGATIVE_TTL = 60;

type HostIdentity = {
  siteId: string;
  slug: string;
  canonicalHost: string | null;
};

type IdentityResolution = {
  identity: HostIdentity | null;
  /** Gate fields from the same `resolve_host` RPC as identity, when not cache-served. */
  freshGate: { passwordEnabled: boolean; gateVersion: number } | null;
};

type CachedHost = { hit: HostIdentity | null };

function cacheKey(hostKey: string) {
  return `host:${hostKey.trim().toLowerCase()}`;
}

/** Test hook; host identity is not cached in-process. */
export function resetHostMap(): void {}

export function forgetHostKeys(_keys?: string[]): void {
  void _keys;
  /* invalidateSiteCaches expires runtime-cache tags */
}

function runtimeCache() {
  try {
    return getCache();
  } catch {
    return null;
  }
}

async function resolveHostIdentity(
  hostKey: string,
): Promise<IdentityResolution> {
  const key = cacheKey(hostKey);
  const cache = runtimeCache();
  if (cache) {
    try {
      const stored = (await cache.get(key)) as CachedHost | null;
      if (stored && typeof stored === "object" && "hit" in stored) {
        return { identity: stored.hit, freshGate: null };
      }
    } catch {
      /* fall through to the RPC */
    }
  }

  const value = await resolveHostInMiddleware(hostKey);
  const identity: HostIdentity | null = value
    ? {
        siteId: value.siteId,
        slug: value.slug,
        canonicalHost: value.canonicalHost,
      }
    : null;
  const freshGate = value
    ? {
        passwordEnabled: value.passwordEnabled,
        gateVersion: value.gateVersion,
      }
    : null;
  if (cache) {
    const tags = identity ? [`site:${identity.siteId}`, key] : [key];
    try {
      await cache.set(key, { hit: identity } satisfies CachedHost, {
        ttl: identity ? POSITIVE_TTL : NEGATIVE_TTL,
        tags,
      });
    } catch {
      /* RPC result still valid */
    }
  }
  return { identity, freshGate };
}

/**
 * Host → site. Password-on is loaded separately on every resolution so a
 * toggled lock is not hidden behind the host identity cache.
 */
export async function resolveHost(
  hostKey: string,
): Promise<ResolvedHost | null> {
  const { identity, freshGate } = await resolveHostIdentity(hostKey);
  if (!identity) return null;
  const gate =
    freshGate ?? (await resolveSiteGate(identity.siteId, identity.slug));
  return { ...identity, ...gate };
}
