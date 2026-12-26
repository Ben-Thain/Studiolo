import type { Metadata } from "next";
import {
  ClientsHub,
  ClientsHubHeaderActions,
} from "@/components/sites/clients-hub";
import { PageColumn } from "@/components/ui/page-column";
import { PageHead } from "@/components/ui/page-head";
import { isResendConfigured } from "@/lib/email/resend-config";
import { listRoomsForSite } from "@/app/(app)/sites/[siteId]/actions/client-rooms";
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
  if (!isResendConfigured()) return SUBMISSIONS_COPY.clientsLead;
  const user = await requireUser();
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("notification_email")
    .eq("id", user.id)
    .maybeSingle();
  const email = profile?.notification_email?.trim() || user.email?.trim();
  if (!email) return SUBMISSIONS_COPY.clientsLead;
  return SUBMISSIONS_COPY.clientsLead;
}

export default async function SubmissionsPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  const site = await getSite(siteId);
  const [rows, lead, rooms] = await Promise.all([
    listSubmissionRows(siteId, 0),
    submissionsLead(),
    listRoomsForSite(siteId),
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
          <div className="hidden min-[900px]:block">
            <ClientsHubHeaderActions
              siteId={siteId}
              siteName={site.name}
              siteLive={site.status === "live"}
            />
          </div>
        }
      />
      <ClientsHub
        siteId={siteId}
        siteName={site.name}
        siteLive={site.status === "live"}
        initialRows={rows}
        linkNames={linkNames}
        rooms={rooms}
      />
    </PageColumn>
  );
}