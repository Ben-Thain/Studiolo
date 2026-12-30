/** Path segment depth (e.g. /sites → 1, /sites/uuid/clients → 3). */
export function mobileRouteDepth(pathname: string): number {
  return pathname.split("/").filter(Boolean).length;
}

function siteRoot(pathname: string): string | null {
  const match = pathname.match(/^\/sites\/[^/]+/);
  return match?.[0] ?? null;
}

/**
 * Push for drill-in/out; crossfade for sibling tabs at the same depth.
 */
export function resolveMobileTransitionMode(
  previousPath: string,
  nextPath: string,
): "push" | "sibling" {
  if (previousPath === nextPath) return "sibling";
  const prevDepth = mobileRouteDepth(previousPath);
  const nextDepth = mobileRouteDepth(nextPath);
  if (prevDepth !== nextDepth) return "push";
  const prevSite = siteRoot(previousPath);
  const nextSite = siteRoot(nextPath);
  if (prevSite && nextSite && prevSite === nextSite) return "sibling";
  return "push";
}