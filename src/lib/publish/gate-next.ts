/** Reject open redirects; only same-host relative paths are allowed. */
export function sanitizeGateNext(next: string | null | undefined): string {
  const value = (next ?? "/").trim();
  if (!value.startsWith("/")) return "/";
  if (value.startsWith("//")) return "/";
  if (value.includes("://")) return "/";
  if (value.includes("\\")) return "/";
  return value;
}
