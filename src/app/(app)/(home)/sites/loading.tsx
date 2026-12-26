import { Skeleton } from "@/components/ui/feedback";
import { PageColumn } from "@/components/ui/page-column";
import { PageHead } from "@/components/ui/page-head";
import { HOME_COPY } from "@/lib/home/copy";

export default function SitesLoading() {
  return (
    <PageColumn className="max-w-[820px] py-8 min-[900px]:py-12">
      <PageHead size="responsive" title={HOME_COPY.sitesTitle} />
      <div role="status" className="w-full">
        <span className="sr-only">Loading sites</span>
        <Skeleton rows={3} size="responsive" />
      </div>
    </PageColumn>
  );
}