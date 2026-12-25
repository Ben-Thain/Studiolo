const MS_PER_HOUR = 60 * 60 * 1000;
const WAIT_HOURS = 72;

/** Whole days since created_at for Waiting line (first at 72h → "Waiting 3 days"). */
export function waitingDays(
  createdAtIso: string,
  now = new Date(),
): number | null {
  const created = new Date(createdAtIso).getTime();
  const ageMs = now.getTime() - created;
  if (ageMs < WAIT_HOURS * MS_PER_HOUR) return null;
  const days = Math.floor(ageMs / (24 * MS_PER_HOUR));
  return Math.max(3, days);
}

export function waitingLabel(days: number): string {
  if (days >= 30) return "Waiting 30+ days";
  return `Waiting ${days} days`;
}

export function repliedLabel(repliedAtIso: string, now = new Date()): string {
  const replied = new Date(repliedAtIso);
  const sameDay =
    replied.getUTCFullYear() === now.getUTCFullYear() &&
    replied.getUTCMonth() === now.getUTCMonth() &&
    replied.getUTCDate() === now.getUTCDate();
  if (sameDay) return "Replied today";
  return `Replied ${replied.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  })}`;
}

export function viaLinkLabel(label: string): string {
  const trimmed = label.trim();
  return `via ${trimmed}\u2019s link`;
}
