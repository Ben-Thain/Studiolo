import type { Metadata } from "next";
import { SettingsForm } from "@/components/sites/settings-form";
import { studioloAddressParts } from "@/lib/addresses";
import { getSite } from "@/lib/sites/data";
import { signedSiteAssetUrls } from "@/lib/sites/settings-assets";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings · Studiolo" };

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  const supabase = await createClient();
  const [site, settingsResult, secretResult] = await Promise.all([
    getSite(siteId),
    supabase
      .from("sites")
      .select(
        "seo_title, seo_description, og_asset_id, favicon_asset_id, gate_version",
      )
      .eq("id", siteId)
      .maybeSingle(),
    createAdminClient()
      .from("sites")
      .select("password_hash")
      .eq("id", siteId)
      .maybeSingle(),
  ]);
  const { data, error } = settingsResult;
  if (error || !data) throw new Error("Could not load settings.");
  const hasPassword = Boolean(secretResult.data?.password_hash);
  const { ogUrl, faviconUrl } = await signedSiteAssetUrls(siteId, {
    og: data.og_asset_id,
    favicon: data.favicon_asset_id,
  });

  return (
    <SettingsForm
      siteId={siteId}
      name={site.name}
      slug={site.slug}
      slugLocked={site.slugLocked}
      addressParts={studioloAddressParts()}
      host={site.address}
      live={site.status === "live"}
      domain={site.domain}
      passwordOn={site.passwordOn}
      hasPassword={hasPassword}
      gateVersion={data.gate_version}
      seoTitle={data.seo_title ?? ""}
      seoDescription={data.seo_description ?? ""}
      ogAssetId={data.og_asset_id}
      ogUrl={ogUrl}
      faviconAssetId={data.favicon_asset_id}
      faviconUrl={faviconUrl}
    />
  );
}