import type { Metadata } from "next";
import { SitesList } from "@/components/home/sites-list";
import { FirstSite } from "@/components/sites/first-site";
import { MobileNewSite } from "@/components/sites/mobile-new-site";
import { NewSiteButton } from "@/components/sites/new-site-dialog";
import { PageColumn } from "@/components/ui/page-column";
import { PageHead } from "@/components/ui/page-head";
import { studioloAddressParts } from "@/lib/addresses";
import { HOME_COPY } from "@/lib/home/copy";
import { RecentlyDeletedLink } from "@/components/home/recently-deleted-link";
import { countRestorableSites, listSites } from "@/lib/home/data";

export const metadata: Metadata = { title: "Sites · Studiolo" };

export default async function SitesPage({
  searchParams,
}: {
  searchParams: Promise<{
    new?: string;
    highlight?: string;
    template?: string;
    name?: string;
    step?: string;
    focus?: string;
  }>;
}) {
  const [sites, restorableCount, params] = await Promise.all([
    listSites(),
    countRestorableSites(),
    searchParams,
  ]);
  const parts = studioloAddressParts();
  if (sites.length === 0) {
    return (
      <>
        <FirstSite
          key={`${params.template ?? "blank"}:${params.name ?? ""}`}
          parts={parts}
          restorableCount={restorableCount}
          initialTemplate={params.template}
          initialName={params.name}
          focusName={params.focus === "name"}
        />
        {params.new === "1" ? (
          <MobileNewSite
            key={`${params.step ?? "1"}:${params.template ?? "blank"}:${params.name ?? ""}`}
            parts={parts}
            initialTemplate={params.template}
            initialName={params.name}
            initialStep={params.step}
          />
        ) : null}
      </>
    );
  }
  return (
    <PageColumn className="max-w-[760px] py-6 pb-32 min-[900px]:py-10" surface>
      <PageHead
        size="responsive"
        iosLargeTitle
        title={
          <>
            {HOME_COPY.sitesTitle}
            <span className="ml-2 align-middle text-[15px] font-normal text-ink-3 tabular min-[900px]:hidden">
              {sites.length}
            </span>
          </>
        }
        action={
          <span className="sr-only">
            <NewSiteButton
              key={`${params.template ?? "still"}:${params.name ?? ""}`}
              parts={parts}
              requested={params.new === "1"}
              initialTemplate={params.template}
              initialName={params.name}
              focusName={params.focus === "name"}
              initialStep={params.step}
            />
          </span>
        }
      />
      <SitesList sites={sites} highlightId={params.highlight} />
      {restorableCount > 0 ? (
        <RecentlyDeletedLink count={restorableCount} className="mt-6" />
      ) : null}
    </PageColumn>
  );
}
