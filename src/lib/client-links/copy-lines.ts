import { holdLineFor } from "@/lib/client-links/hold";
import type { ClientLinkRow } from "@/lib/client-links/types";

function formatOpenedDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const sameYear = date.getUTCFullYear() === now.getUTCFullYear();
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  });
}

export function openedLine(count: number, lastIso: string | null): string {
  if (count <= 0) return "Not opened yet";
  if (count === 1) {
    const when = lastIso ? formatOpenedDate(lastIso) : "";
    return when ? `Opened once · ${when}` : "Opened once";
  }
  const when = lastIso ? formatOpenedDate(lastIso) : "";
  return when
    ? `Opened ${count} times · last ${when}`
    : `Opened ${count} times`;
}

export function extrasLine(
  link: Pick<
    ClientLinkRow,
    | "active"
    | "note"
    | "pinned_label"
    | "pinned_element_id"
    | "show_prices"
    | "hold_text"
    | "hold_until"
  >,
  todayUtc: string,
): string {
  if (!link.active) return "Turned off · Visitors see a not-found page";
  const parts: string[] = [];
  if (link.note?.trim()) parts.push("Note");
  if (link.pinned_element_id || link.pinned_label) {
    const label = link.pinned_label?.replace(/,.*$/, "").trim();
    parts.push(label ? `${label} first` : "Project first");
  }
  if (link.show_prices) parts.push("Prices");
  const hold = holdLineFor(link, todayUtc);
  if (hold) {
    const until = hold.replace(/^.*until /, "").replace(/\.$/, "");
    parts.push(`Hold until ${until}`);
  }
  return parts.length ? parts.join(" · ") : "No extras";
}
