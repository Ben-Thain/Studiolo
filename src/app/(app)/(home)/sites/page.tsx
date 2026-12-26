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
    <PageColumn>
      <PageHead
        size="responsive"
        title={HOME_COPY.sitesTitle}
        lead={HOME_COPY.sitesLead}
        action={
          <NewSiteButton
            key={`${params.template ?? "blank"}:${params.name ?? ""}`}
            parts={parts}
            requested={params.new === "1"}
            initialTemplate={params.template}
            initialName={params.name}
            focusName={params.focus === "name"}
            initialStep={params.step}
          />
        }
      />
      <SitesList sites={sites} highlightId={params.highlight} />
      <p className="mt-4 hidden text-center text-xs leading-4 text-ink-3 min-[900px]:block">
        {HOME_COPY.sitesTableFootnote}
      </p>
      <p className="mt-4 text-center text-xs leading-4 text-ink-3 min-[900px]:hidden">
        {HOME_COPY.sitesTableFootnoteTouch}
      </p>
      {restorableCount > 0 ? (
        <div className="border-t border-line pt-2 min-[900px]:border-0 min-[900px]:pt-0">
          <RecentlyDeletedLink
            count={restorableCount}
            className="min-[900px]:mt-2"
          />
        </div>
      ) : null}
    </PageColumn>
  );
}
