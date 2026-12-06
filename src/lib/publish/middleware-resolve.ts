import { createClient } from "@supabase/supabase-js";
import { supabasePublicConfig } from "@/lib/supabase/config";
import type { Database } from "@/types/database";
import type { ResolvedHost } from "@/lib/publish/types";

export async function resolveHostInMiddleware(
  hostKey: string,
): Promise<ResolvedHost | null> {
  const config = supabasePublicConfig();
  if (!config) return null;
  const client = createClient<Database>(config.url, config.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
  const { data, error } = await client.rpc("resolve_host", { h: hostKey });
  if (error || !data?.length) return null;
  const row = data[0]!;
  return {
    siteId: row.site_id,
    slug: row.slug,
    passwordEnabled: row.password_enabled,
    gateVersion: row.gate_version,
    canonicalHost: row.canonical_host,
  };
}
