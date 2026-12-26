import { createHash } from "node:crypto";

/** Bot / preview UAs must not increment visit counts. */
const BOT_UA =
  /bot|crawler|spider|preview|headless|lighthouse|bytespider|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|discord/i;

export function isViewBotUserAgent(userAgent: string | null): boolean {
  if (!userAgent?.trim()) return false;
  return BOT_UA.test(userAgent);
}

export function isViewPrefetchRequest(headers: {
  get(name: string): string | null;
}): boolean {
  const check = (value: string | null) => {
    if (!value) return false;
    const first = value.split(",")[0]?.trim().toLowerCase() ?? "";
    return first.startsWith("prefetch") || first.includes("prerender");
  };
  return check(headers.get("Sec-Purpose")) || check(headers.get("Purpose"));
}

export function viewRateBucket(ip: string, siteId: string, salt: string): string {
  return createHash("sha256")
    .update(`view|${ip}|${siteId}|${salt}`)
    .digest("hex");
}

export function clientIpFromRequest(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "0.0.0.0";
}