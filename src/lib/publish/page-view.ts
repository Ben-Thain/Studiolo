/** Document requests count. Flights, prefetches and HEAD do not. */
export const METHOD_HEADER = "x-studiolo-method";

function isPrefetch(value: string | null): boolean {
  if (!value) return false;
  const first = value.split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("prefetch");
}

export function shouldCountPageView(header: {
  get(name: string): string | null;
}): boolean {
  const method = (header.get(METHOD_HEADER) ?? "GET").toUpperCase();
  if (method !== "GET") return false;
  if (header.get("RSC") === "1") return false;
  if (header.get("Next-Router-Prefetch") === "1") return false;
  if (header.get("Next-Router-Segment-Prefetch") === "1") return false;
  if (isPrefetch(header.get("Purpose"))) return false;
  if (isPrefetch(header.get("Sec-Purpose"))) return false;
  return true;
}
