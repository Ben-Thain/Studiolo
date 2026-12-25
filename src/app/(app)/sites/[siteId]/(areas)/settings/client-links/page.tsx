import type { Metadata } from "next";
import { ClientLinksManager } from "@/components/sites/client-links-manager";
import { PageColumn } from "@/components/ui/page-column";
import { PageHead } from "@/components/ui/page-head";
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
  const live = site.status === "live";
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

  const managerProps = {
    siteId,
    siteName: site.name,
    siteLive: live,
    links: rows,
    highlightLinkId,
  };

  return (
    <PageColumn>
      <PageHead
        title={CLIENT_COPY.clientLinks}
        lead={CLIENT_COPY.listPageLead(site.name)}
        action={
          rows.length > 0 ? (
            <ClientLinksManager {...managerProps} trigger="header" />
          ) : undefined
        }
      />
      {!live ? (
        <p className="-mt-4 mb-6 text-xs leading-4 text-ink-3">
          {CLIENT_COPY.publishRequired}
        </p>
      ) : null}
      <ClientLinksManager {...managerProps} trigger="list" />
    </PageColumn>
  );
}
