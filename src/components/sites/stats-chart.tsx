"use client";

import { useMemo, useState } from "react";
import type { StatsDayRow } from "@/components/sites/stats-panel";
import { cn } from "@/lib/utils";

export function StatsChart({
  days,
  max,
  ariaSummary,
}: {
  days: StatsDayRow[];
  max: number;
  ariaSummary: string;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const peakKey = useMemo(() => {
    let best = days[0];
    for (const d of days) {
      if (d.views > (best?.views ?? 0)) best = d;
    }
    return best?.key ?? days[0]?.key;
  }, [days]);
  const activeKey = hovered ?? peakKey;
  const mid = Math.round(max / 2);

  return (
    <div>
      <div className="relative pt-6">
        <div
          className="pointer-events-none absolute inset-x-0 top-6 flex flex-col justify-between pb-8"
          style={{ height: 160 }}
          aria-hidden
        >
          {[max, mid, 0].map((value) => (
            <div key={value} className="flex items-center gap-2">
              <span className="w-6 text-right text-[10px] leading-3 text-ink-3 tabular-nums">
                {value}
              </span>
              <span className="h-px flex-1 bg-black/[0.06]" />
            </div>
          ))}
        </div>
        <div
          className="relative ml-8 flex items-end gap-2 min-[600px]:gap-3"
          style={{ height: 160 }}
          role="img"
          aria-label={ariaSummary}
        >
          {days.map((day) => {
            const heightPct = day.views === 0 ? 0 : (day.views / max) * 100;
            const barHeight = Math.max(4, Math.round((heightPct / 100) * 160));
            const active = day.key === activeKey;
            return (
              <div
                key={day.key}
                className="relative flex min-w-0 flex-1 flex-col items-center justify-end"
                onMouseEnter={() => setHovered(day.key)}
                onMouseLeave={() => setHovered(null)}
              >
                {active && day.views > 0 ? (
                  <span className="absolute -top-7 z-10 whitespace-nowrap rounded-full bg-ink px-2.5 py-1 text-[11px] leading-4 font-medium text-bg tabular-nums">
                    {day.views.toLocaleString("en-GB")} visits · {day.label}
                  </span>
                ) : null}
                <button
                  type="button"
                  className="flex w-full max-w-[72px] flex-col items-center justify-end outline-none focus-visible:rounded-md"
                  aria-label={`${day.views} visits, ${day.label}`}
                >
                  <div
                    className={cn(
                      "w-full min-w-[8px] rounded-t-full",
                      day.isToday ? "bg-[#C7C7CC]" : "bg-[#111111]",
                      active && !day.isToday && "opacity-90",
                    )}
                    style={{ height: barHeight }}
                  />
                </button>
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
      </div>
    </div>
  );
}