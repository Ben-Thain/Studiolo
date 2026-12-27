import type { Metadata } from "next";
import { Suspense } from "react";
import {
  ClientsHub,
  ClientsHubHeaderActions,
} from "@/components/sites/clients-hub";
import { PageColumn } from "@/components/ui/page-column";
import { PageHead } from "@/components/ui/page-head";
import { SkeletonBlock } from "@/components/ui/route-loading-shell";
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
  await submissionsLead();

  return (
    <PageColumn className="max-w-[760px] pb-32" surface>
      <PageHead
        size="responsive"
        iosLargeTitle
        iosCompactTop="top-14"
        title={SUBMISSIONS_COPY.title}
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
      <Suspense fallback={<ClientsHubSkeleton />}>
        <ClientsHubSection siteId={siteId} site={site} />
      </Suspense>
    </PageColumn>
  );
}

async function ClientsHubSection({
  siteId,
  site,
}: {
  siteId: string;
  site: Awaited<ReturnType<typeof getSite>>;
}) {
  const [rows, rooms] = await Promise.all([
    listSubmissionRows(siteId, 0),
    listRoomsForSite(siteId),
  ]);
  const linkIds = [
    ...new Set(
      rows.map((r) => r.client_link_id).filter((id): id is string => !!id),
    ),
  ];
  const linkNames = await loadClientLinkNames(siteId, linkIds);

  return (
    <ClientsHub
      siteId={siteId}
      siteName={site.name}
      siteLive={site.status === "live"}
      initialRows={rows}
      linkNames={linkNames}
      rooms={rooms}
    />
  );
}

function ClientsHubSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <SkeletonBlock className="h-10 w-48" />
      <SkeletonBlock className="h-32 w-full" />
      <SkeletonBlock className="h-32 w-full" />
    </div>
  );
}