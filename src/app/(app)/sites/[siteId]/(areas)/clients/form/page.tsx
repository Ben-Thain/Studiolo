import type { Metadata } from "next";
import { ContactFormSettings } from "@/components/sites/contact-form-settings";
import { customQuestionsSchema } from "@/lib/forms/custom-questions";
import { siteClientsPath } from "@/lib/sites/client-routes";
import { getSite } from "@/lib/sites/data";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Contact form · Studiolo" };

export default async function ClientFormSettingsPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  await getSite(siteId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sites")
    .select("custom_questions")
    .eq("id", siteId)
    .maybeSingle();
  if (error || !data) throw new Error("Could not load contact form settings.");
  const parsed = customQuestionsSchema.safeParse(data.custom_questions ?? []);
  const questions = parsed.success ? parsed.data : [];

  return (
    <ContactFormSettings
      siteId={siteId}
      initialQuestions={questions}
      backTo={{ href: siteClientsPath(siteId), label: "Clients" }}
    />
  );
}