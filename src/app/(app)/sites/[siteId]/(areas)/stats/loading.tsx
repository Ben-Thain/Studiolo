import { PageHead } from "@/components/ui/page-head";
import { RouteLoadingShell, SkeletonBlock } from "@/components/ui/route-loading-shell";
import { AREA_COPY } from "@/lib/sites/copy";

export default function StatsLoading() {
  return (
    <RouteLoadingShell className="max-w-[740px]">
      <PageHead
        size="responsive"
        title={AREA_COPY.statsTitle}
        lead={AREA_COPY.statsLead}
      />
      <div className="mt-8 space-y-10" aria-busy="true" aria-live="polite">
        <div className="flex flex-wrap gap-16">
          <SkeletonBlock className="h-16 w-24" />
          <SkeletonBlock className="h-16 w-24" />
        </div>
        <SkeletonBlock className="h-40 w-full" />
      </div>
    </RouteLoadingShell>
  );
}