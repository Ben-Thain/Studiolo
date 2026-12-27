import type { Metadata } from "next";
import { Suspense } from "react";
import { StatsPanel } from "@/components/sites/stats-panel";
import { PageColumn } from "@/components/ui/page-column";
import { PageHead } from "@/components/ui/page-head";
import { SkeletonBlock } from "@/components/ui/route-loading-shell";
import { AREA_COPY } from "@/lib/sites/copy";
import { getSite } from "@/lib/sites/data";
import {
  lastSevenUtcDays,
  sevenDayWindowStartUtc,
} from "@/lib/sites/stats-utc";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Stats · Studiolo" };

export default async function StatsPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  const site = await getSite(siteId);

  if (site.status !== "live") {
    return (
      <PageColumn surface>
        <PageHead
          size="responsive"
          title={AREA_COPY.statsTitle}
          lead={AREA_COPY.statsLead}
        />
        <p className="text-sm leading-5 text-ink-3">
          {AREA_COPY.statsNeverPublished}
        </p>
      </PageColumn>
    );
  }

  return (
    <PageColumn className="max-w-[740px]" surface>
      <PageHead
        size="responsive"
        title={AREA_COPY.statsTitle}
        lead={
          <>
            {AREA_COPY.statsLead}{" "}
            <span className="text-ink-3">Today, in grey, is still counting.</span>
          </>
        }
      />
      <Suspense fallback={<StatsPanelSkeleton />}>
        <StatsPanelData siteId={siteId} />
      </Suspense>
    </PageColumn>
  );
}

async function StatsPanelData({ siteId }: { siteId: string }) {
  const supabase = await createClient();
  const sinceDay = lastSevenUtcDays()[0]!.key;
  const windowStart = sevenDayWindowStartUtc();

  const [viewsResult, submissionsResult] = await Promise.all([
    supabase
      .from("page_views_daily")
      .select("day, views")
      .eq("site_id", siteId)
      .gte("day", sinceDay),
    supabase
      .from("submissions")
      .select("id", { count: "exact", head: true })
      .eq("site_id", siteId)
      .gte("created_at", windowStart),
  ]);

  if (viewsResult.error || submissionsResult.error) {
    throw new Error("Could not load stats.");
  }

  const viewsByDay = new Map(
    (viewsResult.data ?? []).map((row) => [row.day, row.views]),
  );
  const days = lastSevenUtcDays().map((day) => ({
    ...day,
    views: viewsByDay.get(day.key) ?? 0,
  }));
  const visitTotal = days.reduce((sum, d) => sum + d.views, 0);
  const submissionTotal = submissionsResult.count ?? 0;

  return (
    <StatsPanel
      visitTotal={visitTotal}
      submissionTotal={submissionTotal}
      days={days}
    />
  );
}

function StatsPanelSkeleton() {
  return (
    <div className="space-y-10" aria-busy="true" aria-live="polite">
      <div className="flex flex-wrap gap-16">
        <SkeletonBlock className="h-16 w-24" />
        <SkeletonBlock className="h-16 w-24" />
      </div>
      <SkeletonBlock className="h-40 w-full" />
    </div>
  );
}