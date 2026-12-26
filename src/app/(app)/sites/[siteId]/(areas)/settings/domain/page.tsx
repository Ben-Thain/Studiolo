import type { Metadata } from "next";
import { DomainSettingsFlow } from "@/components/sites/domain-settings-flow";
import { PageColumn } from "@/components/ui/page-column";
import { PageHead } from "@/components/ui/page-head";
import { wrongRecordsForDomain } from "@/lib/domains/check";
import { domainsConnectAvailable } from "@/lib/domains/available";
import type { DnsRecordRow } from "@/lib/domains/dns-records";
import { AREA_COPY } from "@/lib/sites/copy";
import { getSite } from "@/lib/sites/data";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Custom domain · Studiolo" };

export default async function DomainPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  const site = await getSite(siteId);
  const supabase = await createClient();
  const { data: domainRow } = await supabase
    .from("domains")
    .select(
      "hostname, alias_hostname, status, dns_records, created_at, connected_at, error_code, error_message",
    )
    .eq("site_id", siteId)
    .maybeSingle();

  const domain =
    domainRow && domainRow.hostname
      ? {
          hostname: domainRow.hostname,
          status: domainRow.status as "pending" | "connected" | "error",
          records: (domainRow.dns_records as DnsRecordRow[] | null) ?? [],
          createdAt: domainRow.created_at,
          connectedAt: domainRow.connected_at,
          errorCode: domainRow.error_code ?? undefined,
          errorMessage: domainRow.error_message,
        }
      : null;

  const wrongRecords =
    domain?.status === "error" && domain.errorCode === "wrong_records"
      ? await wrongRecordsForDomain({
          hostname: domain.hostname,
          alias_hostname: domainRow?.alias_hostname ?? null,
          dns_records: domain.records,
        })
      : [];

  let expiredHostname: string | null = null;
  if (!domain) {
    try {
      const admin = createAdminClient();
      const cutoff = new Date();
      cutoff.setUTCDate(cutoff.getUTCDate() - 30);
      const { data: latest } = await admin
        .from("domain_detachments")
        .select("hostname, reason, status, done_at")
        .eq("site_id", siteId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (
        latest?.reason === "expired" &&
        latest.status === "done" &&
        latest.done_at &&
        latest.done_at >= cutoff.toISOString()
      ) {
        expiredHostname = latest.hostname;
      }
    } catch {
      expiredHostname = null;
    }
  }

  return (
    <PageColumn className="max-w-[640px]">
      <PageHead
        size="desktop"
        title={AREA_COPY.domainTitle}
        lead={AREA_COPY.domainLead}
        className="hidden min-[900px]:block"
      />
      <DomainSettingsFlow
        siteId={site.id}
        domainsAvailable={domainsConnectAvailable()}
        domain={domain}
        siteName={site.name}
        siteStatus={site.status === "live" ? "live" : "draft"}
        studioloUrl={site.url}
        passwordOn={site.passwordOn}
        expiredHostname={expiredHostname}
        wrongRecords={wrongRecords}
      />
    </PageColumn>
  );
}
