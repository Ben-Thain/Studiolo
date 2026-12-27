import type { CanvasSection } from "@/lib/sites/data";

/** Signed read URLs for image assets on a page canvas (draft preview). */
export async function loadPreviewAssetUrls(
  siteId: string,
  sections: CanvasSection[],
) {
  const { createClient } = await import("@/lib/supabase/server");
  const supabase = await createClient();
  const ids = new Set<string>();
  for (const section of sections) {
    for (const element of section.elements) {
      if (element.type !== "image") continue;
      const id = element.content.assetId;
      if (typeof id === "string") ids.add(id);
    }
  }
  const map = new Map<string, string>();
  if (!ids.size) return map;
  const { data } = await supabase
    .from("assets")
    .select("id, path")
    .eq("site_id", siteId)
    .in("id", [...ids]);
  const { createAdminClient } = await import("@/lib/supabase/admin");
  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return map;
  }
  for (const row of data ?? []) {
    const signed = await admin.storage
      .from("site-assets")
      .createSignedUrl(row.path, 3600);
    if (signed.data?.signedUrl) map.set(row.id, signed.data.signedUrl);
  }
  return map;
}