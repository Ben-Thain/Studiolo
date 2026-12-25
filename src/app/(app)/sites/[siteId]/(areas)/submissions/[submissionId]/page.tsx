import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubmissionDetail } from "@/components/sites/submission-detail";
import { parseSubmissionAnswers } from "@/lib/forms/submission-answers";
import { getSite, isUuid } from "@/lib/sites/data";
import { loadClientLinkDisplay } from "@/app/(app)/sites/[siteId]/actions/submissions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Submission · Studiolo" };

export default async function SubmissionPage({
  params,
}: {
  params: Promise<{ siteId: string; submissionId: string }>;
}) {
  const { siteId, submissionId } = await params;
  const site = await getSite(siteId);
  if (!isUuid(submissionId)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("submissions")
    .select(
      "id, name, email, message, created_at, replied_at, client_link_id, client_link_label, answers",
    )
    .eq("site_id", siteId)
    .eq("id", submissionId)
    .maybeSingle();
  if (error) throw new Error("Could not load this submission.");
  if (!data) notFound();

  const linkDisplay = data.client_link_id
    ? await loadClientLinkDisplay(siteId, [data.client_link_id])
    : {};
  const linkRow = data.client_link_id
    ? linkDisplay[data.client_link_id]
    : undefined;
  const liveLinkName = linkRow?.name ?? null;
  const linkActive = linkRow?.active ?? false;

  return (
    <SubmissionDetail
      siteId={siteId}
      siteName={site.name}
      siteLive={site.status === "live"}
      submission={{
        id: data.id,
        name: data.name,
        email: data.email,
        message: data.message,
        created_at: data.created_at,
        replied_at: data.replied_at,
        client_link_id: data.client_link_id,
        client_link_label: data.client_link_label,
        answers: parseSubmissionAnswers(data.answers),
        liveLinkName,
        linkActive,
      }}
    />
  );
}
