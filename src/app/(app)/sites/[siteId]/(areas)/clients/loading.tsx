import { RouteLoadingShell, SkeletonBlock } from "@/components/ui/route-loading-shell";
import { SUBMISSIONS_COPY } from "@/lib/sites/copy";

export default function ClientsLoading() {
  return (
    <RouteLoadingShell>
      <div role="status" className="space-y-6" aria-busy="true">
        <span className="sr-only">Loading {SUBMISSIONS_COPY.title}</span>
        <SkeletonBlock className="h-9 w-40" />
        <SkeletonBlock className="h-4 w-full max-w-lg" />
        <SkeletonBlock className="h-28 w-full rounded-[16px]" />
        <SkeletonBlock className="h-28 w-full rounded-[16px]" />
      </div>
    </RouteLoadingShell>
  );
}