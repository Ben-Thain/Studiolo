import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export async function signedSiteAssetUrls(
  siteId: string,
  assetIds: { og: string | null; favicon: string | null },
): Promise<{ ogUrl: string | null; faviconUrl: string | null }> {
  const pairs = [
    ["og", assetIds.og] as const,
    ["favicon", assetIds.favicon] as const,
  ].filter(([, id]) => id) as (["og" | "favicon", string])[];
  if (!pairs.length) return { ogUrl: null, faviconUrl: null };
  const ids = pairs.map(([, id]) => id);
  const supabase = await createClient();
  const { data } = await supabase
    .from("assets")
    .select("id, path")
    .eq("site_id", siteId)
    .in("id", ids);
  const rows = data ?? [];
  if (!rows.length) return { ogUrl: null, faviconUrl: null };
  const admin = createAdminClient();
  const signed = await admin.storage
    .from("site-assets")
    .createSignedUrls(
      rows.map((row) => row.path),
      3600,
    );
  const byPath = new Map(
    (signed.data ?? []).map((item) => [item.path, item.signedUrl]),
  );
  const byId = new Map(
    rows.map((row) => [row.id, byPath.get(row.path) ?? null]),
  );
  return {
    ogUrl: assetIds.og ? (byId.get(assetIds.og) ?? null) : null,
    faviconUrl: assetIds.favicon ? (byId.get(assetIds.favicon) ?? null) : null,
  };
}