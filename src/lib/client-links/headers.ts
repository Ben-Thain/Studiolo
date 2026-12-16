import { applyPrivateNoStore } from "@/lib/publish/private-response";

export const CLIENT_LINK_ROBOTS = "noindex, nofollow, noarchive";

export function applyClientLinkHeaders(headers: Headers): void {
  applyPrivateNoStore(headers, { varyCookie: true });
  headers.set("X-Robots-Tag", CLIENT_LINK_ROBOTS);
  headers.set("Referrer-Policy", "no-referrer");
}

export function isClientLinkAppPath(pathname: string): boolean {
  return /^\/s\/[^/]+\/c\/[^/]+/.test(pathname);
}

export function isClientLinkTenantPath(pathname: string): boolean {
  return /^\/c\/[^/]+/.test(pathname);
}
