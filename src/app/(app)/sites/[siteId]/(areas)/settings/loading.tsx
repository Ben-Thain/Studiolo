import { RouteLoadingShell, SkeletonBlock } from "@/components/ui/route-loading-shell";

export default function SettingsLoading() {
  return (
    <RouteLoadingShell>
      <div role="status" className="space-y-5" aria-busy="true">
        <span className="sr-only">Loading settings</span>
        <SkeletonBlock className="h-9 w-36" />
        {Array.from({ length: 5 }, (_, i) => (
          <SkeletonBlock key={i} className="h-12 w-full rounded-[14px]" />
        ))}
      </div>
    </RouteLoadingShell>
  );
}