import type { Metadata } from "next";
import { SubmissionsList } from "@/components/sites/submissions-list";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { PageColumn } from "@/components/ui/page-column";
import { PageHead } from "@/components/ui/page-head";
import { isResendConfigured } from "@/lib/email/resend-config";
import {
  listSubmissionRows,
  loadClientLinkNames,
} from "@/app/(app)/sites/[siteId]/actions/submissions";
import { SUBMISSIONS_COPY } from "@/lib/sites/copy";
import { getSite } from "@/lib/sites/data";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Clients · Studiolo" };

async function submissionsLead(): Promise<string> {
  if (!isResendConfigured()) return SUBMISSIONS_COPY.lead;
  const user = await requireUser();
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("notification_email")
    .eq("id", user.id)
    .maybeSingle();
  const email = profile?.notification_email?.trim() || user.email?.trim();
  if (!email) return SUBMISSIONS_COPY.lead;
  return SUBMISSIONS_COPY.leadWithEmail(email);
}

export default async function SubmissionsPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  await getSite(siteId);
  const [rows, lead] = await Promise.all([
    listSubmissionRows(siteId, 0),
    submissionsLead(),
  ]);
  const linkIds = [
    ...new Set(
      rows.map((r) => r.client_link_id).filter((id): id is string => !!id),
    ),
  ];
  const linkNames = await loadClientLinkNames(siteId, linkIds);

  return (
    <PageColumn>
      <PageHead
        size="responsive"
        title={SUBMISSIONS_COPY.title}
        lead={lead}
        action={
          <Button
            variant="secondary"
            size="form"
            href={`/sites/${siteId}/settings/contact-form`}
          >
            {SUBMISSIONS_COPY.formSettings}
          </Button>
        }
      />
      {rows.length === 0 ? (
        <SubmissionsEmpty siteId={siteId} />
      ) : (
        <>
          <SubmissionsList
            siteId={siteId}
            initialRows={rows}
            linkNames={linkNames}
          />
          <p className="mt-8 max-w-[944px] text-xs leading-4 text-ink-3">
            {SUBMISSIONS_COPY.waitingFootnote}
          </p>
        </>
      )}
    </PageColumn>
  );
}

function SubmissionsEmpty({ siteId }: { siteId: string }) {
  return (
    <div className="flex max-w-[944px] flex-col items-start gap-3 py-8">
      <Icon name="inbox" size={24} className="text-ink-3" aria-hidden />
      <h2 className="text-sm leading-5 font-medium text-ink">
        {SUBMISSIONS_COPY.emptyTitle}
      </h2>
      <p className="text-sm leading-5 text-ink-3">
        {SUBMISSIONS_COPY.emptyLead}
      </p>
      <Button
        variant="secondary"
        size="form"
        className="max-[899px]:hidden"
        href={`/sites/${siteId}/settings/contact-form`}
      >
        {SUBMISSIONS_COPY.formSettings}
      </Button>
      <Button
        variant="secondary"
        size="touch"
        className="mt-1 w-full min-[900px]:hidden"
        href={`/sites/${siteId}/settings/contact-form`}
      >
        {SUBMISSIONS_COPY.formSettings}
      </Button>
    </div>
  );
}
