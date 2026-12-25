import type { Metadata } from "next";
import { SettingsForm } from "@/components/sites/settings-form";
import { studioloAddressParts } from "@/lib/addresses";
import { customQuestionsSchema } from "@/lib/forms/custom-questions";
import { getSite } from "@/lib/sites/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings · Studiolo" };

async function assetUrl(siteId: string, assetId: string | null) {
  if (!assetId) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("assets")
    .select("path")
    .eq("id", assetId)
    .eq("site_id", siteId)
    .maybeSingle();
  if (!data?.path) return null;
  const signed = await createAdminClient()
    .storage.from("site-assets")
    .createSignedUrl(data.path, 3600);
  return signed.data?.signedUrl ?? null;
}

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  const site = await getSite(siteId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sites")
    .select(
      "seo_title, seo_description, og_asset_id, favicon_asset_id, gate_version, custom_questions",
    )
    .eq("id", siteId)
    .maybeSingle();
  if (error || !data) throw new Error("Could not load settings.");
  const admin = createAdminClient();
  const secret = await admin
    .from("sites")
    .select("password_hash")
    .eq("id", siteId)
    .maybeSingle();
  const hasPassword = Boolean(secret.data?.password_hash);
  const questionsParsed = customQuestionsSchema.safeParse(
    data.custom_questions ?? [],
  );
  const contactQuestionCount = questionsParsed.success
    ? questionsParsed.data.length
    : 0;
  const [ogUrl, faviconUrl] = await Promise.all([
    assetUrl(siteId, data.og_asset_id),
    assetUrl(siteId, data.favicon_asset_id),
  ]);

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
      contactQuestionCount={contactQuestionCount}
    />
  );
}
