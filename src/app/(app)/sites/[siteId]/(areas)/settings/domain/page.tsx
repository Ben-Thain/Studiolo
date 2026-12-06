import type { Metadata } from "next";
import Link from "next/link";
import { DomainSettingsFlow } from "@/components/sites/domain-settings-flow";
import { Icon } from "@/components/ui/icons";
import { domainsConnectAvailable } from "@/lib/domains/available";
import type { DnsRecordRow } from "@/lib/domains/dns-records";
import { AREA_COPY } from "@/lib/sites/copy";
import { getSite } from "@/lib/sites/data";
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
    .select("hostname, status, dns_records")
    .eq("site_id", siteId)
    .maybeSingle();

  const domain =
    domainRow && domainRow.hostname
      ? {
          hostname: domainRow.hostname,
          status: domainRow.status as "pending" | "connected" | "error",
          records: (domainRow.dns_records as DnsRecordRow[] | null) ?? [],
        }
      : null;

  return (
    <div className="max-w-[640px]">
      <Link
        href={`/sites/${siteId}/settings`}
        className="-ml-1 inline-flex min-h-11 items-center gap-1 rounded-control px-1 text-sm leading-5 text-ink-2 min-[900px]:min-h-8"
      >
        <Icon name="chevron-left" size={16} />
        {AREA_COPY.backToSettings}
      </Link>
      <h1 className="mt-4 text-2xl leading-8 font-medium tracking-[-0.02em] text-ink">
        {AREA_COPY.domainTitle}
      </h1>
      <p className="mt-1 text-sm leading-5 text-ink-3">
        {AREA_COPY.domainLead}
      </p>
      <div className="mt-6">
        <DomainSettingsFlow
          siteId={site.id}
          domainsAvailable={domainsConnectAvailable()}
          domain={domain}
        />
      </div>
    </div>
  );
}
