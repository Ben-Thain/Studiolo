import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { SiteShell } from "@/components/sites/site-shell";
import { getAccountLine } from "@/lib/home/data";
import { listClientLinks } from "@/app/(app)/sites/[siteId]/actions/client-links";
import { countClientsSidebarBadge } from "@/app/(app)/sites/[siteId]/actions/client-rooms";
import { clientLinkUrl } from "@/lib/client-links/urls";
import { getPublicEnv } from "@/lib/env";
import { getSite, getSitePages, homePageOf } from "@/lib/sites/data";

// The site shell for the site areas. Preview lives outside this route group
// so it does not depend on a client-supplied path header.
export default async function SiteLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  const site = await getSite(siteId);
  const [pages, account, unreadEnquiries, clientLinks] = await Promise.all([
    getSitePages(siteId),
    getAccountLine(),
    countClientsSidebarBadge(siteId),
    site.status === "live" ? listClientLinks(siteId) : Promise.resolve([]),
  ]);
  const home = homePageOf(pages);
  if (!home) notFound();
  const env = getPublicEnv();
  const linkRows =
    site.status === "live"
      ? clientLinks.map((row) => ({
          id: row.id,
          name: row.name,
          token: row.token,
          url: clientLinkUrl({
            slug: site.slug,
            token: row.token,
            canonicalHost:
              site.domain?.status === "connected" ? site.domain.hostname : null,
            appOrigin: env.NEXT_PUBLIC_APP_URL,
          }),
          note: row.note,
          active: row.active,
          opens_count: row.opens_count,
          last_opened_at: row.last_opened_at,
          show_prices: row.show_prices,
          pinned_label: row.pinned_label,
          pinned_element_id: row.pinned_element_id,
          hold_text: row.hold_text,
          hold_until: row.hold_until,
          services: (row.services ?? []) as {
            name: string;
            line?: string;
            price: number;
          }[],
        }))
      : [];
  return (
    <SiteShell
      site={{
        id: site.id,
        name: site.name,
        status: site.status,
        passwordOn: site.passwordOn,
        address: site.address,
        url: site.url,
        studioloAddress: site.studioloAddress,
        domain: site.domain,
        lastPublishedAt: site.lastPublishedAt,
        clientLinks: linkRows,
      }}
      pages={pages.map(({ id, title }) => ({ id, title }))}
      homePageId={home.id}
      trialText={account.trialText}
      initials={account.initials}
      accountName={account.name}
      unreadEnquiries={unreadEnquiries}
    >
      {children}
    </SiteShell>
  );
}
