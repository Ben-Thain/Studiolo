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
    <PageColumn>
      <PageHead
        size="desktop"
        title={SITES_COPY.recentlyDeletedTitle}
        lead={SITES_COPY.recentlyDeletedLead}
      />
      <DeletedSitesTable sites={sites} />
      <p className="mt-6 max-w-[560px] text-xs leading-4 text-ink-3">
        {SITES_COPY.recentlyDeletedFootnote}
      </p>
    </PageColumn>
  );
}
