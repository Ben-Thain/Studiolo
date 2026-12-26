import { PageColumn } from "@/components/ui/page-column";
import { PageHead } from "@/components/ui/page-head";
import { AREA_COPY } from "@/lib/sites/copy";

export default function StatsLoading() {
  return (
    <PageColumn>
      <PageHead
        size="responsive"
        title={AREA_COPY.statsTitle}
        lead={AREA_COPY.statsLead}
      />
      <div className="space-y-10" aria-busy="true" aria-live="polite">
        <div className="flex flex-wrap gap-16">
          <KpiSkeleton />
          <KpiSkeleton />
        </div>
        <div className="flex items-end gap-3 border-b border-line pb-2 pt-4 min-[600px]:gap-4">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="flex min-w-0 flex-1 flex-col items-center">
              <div className="mb-2 h-4 w-6 animate-pulse rounded bg-fill-selected motion-reduce:animate-none" />
              <div
                className="w-full max-w-[72px] animate-pulse rounded-t-[2px] bg-fill-selected motion-reduce:animate-none"
                style={{ height: i % 2 === 0 ? 96 : 128 }}
              />
              <div className="mt-2 h-4 w-10 animate-pulse rounded bg-fill-selected motion-reduce:animate-none" />
            </div>
          ))}
        </div>
      </div>
    </PageColumn>
  );
}

function KpiSkeleton() {
  return (
    <div>
      <div className="h-4 w-16 animate-pulse rounded bg-fill-selected motion-reduce:animate-none" />
      <div className="mt-2 h-10 w-20 animate-pulse rounded bg-fill-selected motion-reduce:animate-none min-[900px]:h-12 min-[900px]:w-24" />
    </div>
  );
}