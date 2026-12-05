/** Document requests count. RSC flights and prefetches do not. */
export function shouldCountPageView(header: {
  get(name: string): string | null;
}): boolean {
  return (
    header.get("RSC") !== "1" && header.get("Next-Router-Prefetch") !== "1"
  );
}
