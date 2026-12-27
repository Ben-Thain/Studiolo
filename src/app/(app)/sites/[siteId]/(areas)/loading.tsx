import { RouteLoadingShell, SkeletonBlock } from "@/components/ui/route-loading-shell";

export default function SiteAreaLoading() {
  return (
    <RouteLoadingShell>
      <div role="status" className="space-y-6">
        <span className="sr-only">Loading</span>
        <SkeletonBlock className="h-9 w-48" />
        <SkeletonBlock className="h-4 w-full max-w-md" />
        <SkeletonBlock className="h-40 w-full" />
      </div>
    </RouteLoadingShell>
  );
}