import { RouteLoadingShell, SkeletonBlock } from "@/components/ui/route-loading-shell";

export default function AccountLoading() {
  return (
    <RouteLoadingShell className="max-w-[600px]">
      <div role="status" className="space-y-5" aria-busy="true">
        <span className="sr-only">Loading account</span>
        <SkeletonBlock className="h-9 w-32" />
        <SkeletonBlock className="h-12 w-full rounded-[14px]" />
        <SkeletonBlock className="h-12 w-full rounded-[14px]" />
        <SkeletonBlock className="h-24 w-full rounded-[16px]" />
      </div>
    </RouteLoadingShell>
  );
}