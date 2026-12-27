import { PageHead } from "@/components/ui/page-head";
import { RouteLoadingShell, SkeletonBlock } from "@/components/ui/route-loading-shell";
import { HOME_COPY } from "@/lib/home/copy";

export default function SitesLoading() {
  return (
    <RouteLoadingShell className="max-w-[820px]">
      <PageHead size="responsive" title={HOME_COPY.sitesTitle} />
      <div role="status" className="mt-6 space-y-3">
        <span className="sr-only">Loading sites</span>
        {Array.from({ length: 3 }, (_, i) => (
          <SkeletonBlock key={i} className="h-[108px] w-full rounded-[16px]" />
        ))}
      </div>
    </RouteLoadingShell>
  );
}