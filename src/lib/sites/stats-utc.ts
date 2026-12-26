/** Day boundaries for Stats are UTC (labels and rollups). */

export function utcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function startOfUtcDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
}

/** Oldest → today: 7 UTC calendar days including today. */
export function lastSevenUtcDays(now = new Date()): {
  key: string;
  label: string;
  isToday: boolean;
}[] {
  const today = startOfUtcDay(now);
  const todayKey = utcDateKey(today);
  const formatter = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const out: { key: string; label: string; isToday: boolean }[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(today);
    d.setUTCDate(d.getUTCDate() - offset);
    const key = utcDateKey(d);
    out.push({
      key,
      label: formatter.format(d),
      isToday: key === todayKey,
    });
  }
  return out;
}

export function sevenDayWindowStartUtc(now = new Date()): string {
  const days = lastSevenUtcDays(now);
  return `${days[0]!.key}T00:00:00.000Z`;
}