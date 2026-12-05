import { getCache } from "@vercel/functions";
import { resolveHostInMiddleware } from "@/lib/publish/middleware-resolve";
import type { ResolvedHost } from "@/lib/publish/types";

const POSITIVE_TTL = 300;
const NEGATIVE_TTL = 60;

type CachedHost = { hit: ResolvedHost | null };

const memory = new Map<string, { value: ResolvedHost | null; exp: number }>();

function cacheKey(hostKey: string) {
  return `host:${hostKey.trim().toLowerCase()}`;
}

/** Test and invalidation hook. The local Map is not part of the Vercel cache. */
export function resetHostMap(): void {
  memory.clear();
}

export function forgetHostKeys(keys: string[]): void {
  for (const key of keys) memory.delete(cacheKey(key));
}

function remember(key: string, value: ResolvedHost | null) {
  memory.set(key, {
    value,
    exp: Date.now() + (value ? POSITIVE_TTL : NEGATIVE_TTL) * 1000,
  });
}

function runtimeCache() {
  try {
    return getCache();
  } catch {
    return null;
  }
}

/**
 * Host → site, without a database call on a hit. Positive entries last 300s
 * and negative entries 60s. Tags let invalidateSiteCaches drop them.
 */
export async function resolveHost(
  hostKey: string,
): Promise<ResolvedHost | null> {
  const key = cacheKey(hostKey);
  const now = Date.now();
  const local = memory.get(key);
  if (local && local.exp > now) return local.value;

  const cache = runtimeCache();
  if (cache) {
    try {
      const stored = (await cache.get(key)) as CachedHost | null;
      if (stored && typeof stored === "object" && "hit" in stored) {
        remember(key, stored.hit);
        return stored.hit;
      }
    } catch {
      /* fall through to the RPC */
    }
  }

  const value = await resolveHostInMiddleware(hostKey);
  remember(key, value);
  if (cache) {
    const tags = value ? [`site:${value.siteId}`, key] : [key];
    try {
      await cache.set(key, { hit: value } satisfies CachedHost, {
        ttl: value ? POSITIVE_TTL : NEGATIVE_TTL,
        tags,
      });
    } catch {
      /* the in-memory entry still covers this process */
    }
  }
  return value;
}
