import type { ClientLinkRow } from "@/lib/client-links/types";

function formatHoldDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y!, m! - 1, d!));
  return date.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

export function holdLineFor(
  link: Pick<ClientLinkRow, "hold_text" | "hold_until">,
  todayUtc: string,
): string | null {
  if (!link.hold_text || !link.hold_until) return null;
  if (link.hold_until < todayUtc) return null;
  return `${link.hold_text} until ${formatHoldDate(link.hold_until)}.`;
}
