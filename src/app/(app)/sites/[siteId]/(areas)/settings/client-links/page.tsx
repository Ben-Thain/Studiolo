import type { Metadata } from "next";
import Link from "next/link";
import { ClientLinksManager } from "@/components/sites/client-links-manager";
import { Icon } from "@/components/ui/icons";
import { CLIENT_COPY } from "@/lib/sites/copy";
import { getSite } from "@/lib/sites/data";
import { listClientLinks } from "@/app/(app)/sites/[siteId]/actions/client-links";
import { clientLinkUrl } from "@/lib/client-links/urls";
import { getPublicEnv } from "@/lib/env";

export const metadata: Metadata = { title: "Client links · Studiolo" };

export default async function ClientLinksSettingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ link?: string }>;
}) {
  const { siteId } = await params;
  const { link: highlightLinkId } = await searchParams;
  const site = await getSite(siteId);
  const links = await listClientLinks(siteId);
  const env = getPublicEnv();
  const appOrigin = env.NEXT_PUBLIC_APP_URL;
  const canonical =
    site.domain?.status === "connected" ? site.domain.hostname : null;
  const rows = links.map((row) => ({
    ...row,
    url: clientLinkUrl({
      slug: site.slug,
      token: row.token,
      canonicalHost: canonical,
      appOrigin,
    }),
    services: (row.services ?? []) as {
      name: string;
      line?: string;
      price: number;
    }[],
  }));

  return (
    <div className="max-w-[944px]">
      <Link
        href={`/sites/${siteId}/settings`}
        className="inline-flex items-center gap-1 text-[13px] leading-5 text-ink-2"
      >
        <Icon name="chevron-left" size={16} />
        Settings
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl leading-8 font-medium tracking-[-0.02em] text-ink">
            {CLIENT_COPY.clientLinks}
          </h1>
          <p className="mt-1 text-sm leading-5 text-ink-3">
            {CLIENT_COPY.listPageLead(site.name)}
          </p>
          {site.status !== "live" ? (
            <p className="mt-2 text-xs leading-4 text-ink-3">
              {CLIENT_COPY.publishRequired}
            </p>
          ) : null}
        </div>
        {rows.length > 0 && site.status === "live" ? (
          <ClientLinksManager
            siteId={siteId}
            siteName={site.name}
            siteLive
            links={rows}
            trigger="header"
          />
        ) : null}
      </div>
      <div className="mt-6">
        <ClientLinksManager
          siteId={siteId}
          siteName={site.name}
          siteLive={site.status === "live"}
          links={rows}
          trigger="list"
          highlightLinkId={highlightLinkId ?? null}
        />
      </div>
    </div>
  );
}
