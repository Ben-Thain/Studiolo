import { resolveHostInMiddleware } from "@/lib/publish/middleware-resolve";

export type SiteGateState = {
  passwordEnabled: boolean;
  gateVersion: number;
};

export function resetGateStateCache(): void {}

export function forgetGateState(_siteId?: string): void {
  void _siteId;
}

/**
 * Password-on state on every request. Never cached: middleware runs in a
 * separate bundle from Server Actions, so Runtime Cache cannot be invalidated
 * reliably across password toggles.
 */
export async function resolveSiteGate(
  siteId: string,
  slug: string,
): Promise<SiteGateState> {
  const row = await resolveHostInMiddleware(slug);
  return {
    passwordEnabled: row?.siteId === siteId ? row.passwordEnabled : false,
    gateVersion: row?.siteId === siteId ? row.gateVersion : 0,
  };
}
