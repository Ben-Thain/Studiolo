import "server-only";

import { readGateCookieFromHeader, verifyGateCookieValue } from "@/lib/publish/gate-cookie";

export async function gateUnlockedForSite(input: {
  cookieHeader: string | null;
  siteId: string;
  gateVersion: number;
  secret: string;
}): Promise<boolean> {
  const raw = readGateCookieFromHeader(input.cookieHeader, input.siteId);
  if (!raw) return false;
  return verifyGateCookieValue(
    raw,
    input.siteId,
    input.gateVersion,
    input.secret,
  );
}