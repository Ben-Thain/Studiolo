import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DeletedSitesTable } from "@/components/home/deleted-sites-table";
import { PageColumn } from "@/components/ui/page-column";
import { PageHead } from "@/components/ui/page-head";
import { listRestorableSites } from "@/lib/home/data";
import { SITES_COPY } from "@/lib/sites/copy";

export const metadata: Metadata = {
  title: "Recently deleted · Studiolo",
};

export default async function RecentlyDeletedPage() {
  const sites = await listRestorableSites();
  if (sites.length === 0) redirect("/sites");

  return (
    <PageColumn className="px-4 py-6 min-[900px]:px-6 min-[900px]:py-8">
      <PageHead
        size="desktop"
        className="hidden min-[900px]:block"
        title={SITES_COPY.recentlyDeletedTitle}
        lead={SITES_COPY.recentlyDeletedLead}
      />
      <div className="min-[900px]:hidden">
        <h1 className="text-[28px] leading-9 font-medium text-ink">
          {SITES_COPY.recentlyDeletedTitle}
        </h1>
        <p className="mt-2 text-base leading-6 text-ink-3">
          {SITES_COPY.recentlyDeletedLead}
        </p>
        <div className="mt-6 border-b border-line" />
      </div>
      <DeletedSitesTable sites={sites} />
      <p className="mt-6 max-w-[560px] text-xs leading-4 text-ink-3 min-[900px]:block">
        <span className="min-[900px]:hidden">
          {SITES_COPY.recentlyDeletedFootnoteMobile}
        </span>
        <span className="hidden min-[900px]:inline">
          {SITES_COPY.recentlyDeletedFootnote}
        </span>
      </p>
    </PageColumn>
  );
}
