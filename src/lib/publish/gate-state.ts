import { getCache } from "@vercel/functions";
import { resolveHostInMiddleware } from "@/lib/publish/middleware-resolve";

export type SiteGateState = {
  passwordEnabled: boolean;
  gateVersion: number;
};

const TTL = 300;

function runtimeCache() {
  try {
    return getCache();
  } catch {
    return null;
  }
}

export function resetGateStateCache(): void {
  /* hook for tests; gate state is not cached in-process */
}

export function forgetGateState(_siteId?: string): void {
  void _siteId;
  /* invalidateSiteCaches expires runtime-cache tags */
}

async function loadGateState(
  siteId: string,
  slug: string,
): Promise<SiteGateState> {
  const row = await resolveHostInMiddleware(slug);
  return {
    passwordEnabled: row?.siteId === siteId ? row.passwordEnabled : false,
    gateVersion: row?.siteId === siteId ? row.gateVersion : 0,
  };
}

/**
 * Fresh password-on state per site. Tagged `site:<id>` so invalidateSiteCaches
 * drops it on every instance. No in-process cache: middleware runs separately
 * from Server Actions and cannot share a local Map.
 */
export async function resolveSiteGate(
  siteId: string,
  slug: string,
): Promise<SiteGateState> {
  const key = `gate:${siteId}`;
  const cache = runtimeCache();
  if (cache) {
    try {
      const stored = (await cache.get(key)) as SiteGateState | null;
      if (
        stored &&
        typeof stored.passwordEnabled === "boolean" &&
        typeof stored.gateVersion === "number"
      ) {
        return stored;
      }
    } catch {
      /* fall through */
    }
  }

  const state = await loadGateState(siteId, slug);
  if (cache) {
    try {
      await cache.set(key, state, { ttl: TTL, tags: [`site:${siteId}`] });
    } catch {
      /* RPC result still valid */
    }
  }
  return state;
}
