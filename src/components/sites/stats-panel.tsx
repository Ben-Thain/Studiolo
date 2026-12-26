import { Icon } from "@/components/ui/icons";
import { AREA_COPY } from "@/lib/sites/copy";

export type StatsDayRow = {
  key: string;
  label: string;
  isToday: boolean;
  views: number;
};

export function StatsPanel({
  visitTotal,
  submissionTotal,
  days,
}: {
  visitTotal: number;
  submissionTotal: number;
  days: StatsDayRow[];
}) {
  const max = Math.max(1, ...days.map((d) => d.views));
  const hasViews = days.some((d) => d.views > 0);
  const ariaSummary = `Visits in the last 7 days: ${visitTotal.toLocaleString("en-GB")}. Daily counts: ${days.map((d) => `${d.label} ${d.views}`).join(", ")}.`;

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap gap-12 min-[900px]:gap-16">
        <Kpi label={AREA_COPY.statsVisits} value={visitTotal} />
        <Kpi label={AREA_COPY.statsSubmissions} value={submissionTotal} />
      </div>

      {hasViews ? (
        <Card days={days} max={max} ariaSummary={ariaSummary} />
      ) : (
        <StatsEmptyChart />
      )}
    </div>
  );
}

function Card({
  days,
  max,
  ariaSummary,
}: {
  days: StatsDayRow[];
  max: number;
  ariaSummary: string;
}) {
  return (
    <div>
      <div
        className="flex items-end gap-2 border-b border-line pb-2 pt-4 min-[600px]:gap-3 min-[900px]:gap-4"
        role="img"
        aria-label={ariaSummary}
      >
        {days.map((day) => {
          const heightPct = day.views === 0 ? 0 : (day.views / max) * 100;
          const barHeightMobile = Math.max(
            4,
            Math.round((heightPct / 100) * 200),
          );
          const barHeightDesktop = Math.max(
            4,
            Math.round((heightPct / 100) * 160),
          );
          return (
            <div
              key={day.key}
              className="flex min-w-0 flex-1 flex-col items-center"
            >
              <span className="mb-2 text-xs leading-4 text-ink-3 tabular">
                {day.views > 0 ? day.views.toLocaleString("en-GB") : ""}
              </span>
              <div className="flex h-[200px] w-full max-w-6 flex-col justify-end min-[900px]:h-[160px] min-[900px]:max-w-[72px]">
                <div
                  className="w-full rounded-t-[2px] min-[900px]:hidden"
                  style={{
                    height: barHeightMobile,
                    backgroundColor: day.isToday ? "#A3A3A3" : "#0A0A0A",
                  }}
                />
                <div
                  className="hidden w-full rounded-t-[2px] min-[900px]:block"
                  style={{
                    height: barHeightDesktop,
                    backgroundColor: day.isToday ? "#A3A3A3" : "#0A0A0A",
                  }}
                />
              </div>
              <span className="mt-2 text-xs leading-4 text-ink-3">
                <span className="min-[900px]:hidden">
                  {day.label.split(" ")[0]}
                </span>
                <span className="hidden min-[900px]:inline">{day.label}</span>
              </span>
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-xs leading-4 text-ink-3">{AREA_COPY.statsFootnote}</p>
      <VisuallyHiddenTable days={days} />
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xs font-medium leading-4 text-ink">{label}</p>
      <p className="mt-1 text-[32px] leading-10 font-medium tracking-[-0.02em] text-ink min-[900px]:text-[40px] min-[900px]:leading-[48px] tabular">
        {value.toLocaleString("en-GB")}
      </p>
    </div>
  );
}

function VisuallyHiddenTable({ days }: { days: StatsDayRow[] }) {
  return (
    <table className="sr-only">
      <caption>Visits per day, UTC</caption>
      <thead>
        <tr>
          <th>Day</th>
          <th>Visits</th>
        </tr>
      </thead>
      <tbody>
        {days.map((d) => (
          <tr key={d.key}>
            <td>{d.label}</td>
            <td>{d.views}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function StatsEmptyChart() {
  return (
    <div className="flex max-w-md flex-col items-start gap-2 py-6">
      <Icon name="chart" size={24} className="text-ink" aria-hidden />
      <p className="text-sm font-medium leading-5 text-ink">{AREA_COPY.noViews}</p>
      <p className="text-sm leading-5 text-ink-3">{AREA_COPY.noViewsLead}</p>
    </div>
  );
}