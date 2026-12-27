/** Parent route for mobile interactive swipe-back inside a site workspace. */
export function siteMobileSwipeBackHref(
  pathname: string,
  siteId: string,
): string | null {
  const root = `/sites/${siteId}`;
  const normalized =
    pathname.endsWith("/") && pathname.length > 1
      ? pathname.slice(0, -1)
      : pathname;

  if (normalized === root) return "/sites";

  if (!normalized.startsWith(`${root}/`)) return null;
  const rest = normalized.slice(`${root}/`.length);

  if (rest === "settings/domain") return `${root}/settings`;

  if (rest.startsWith("settings/")) {
    return rest === "settings" ? "/sites" : `${root}/settings`;
  }

  if (/^clients\/enquiries\/[^/]+/.test(rest)) return `${root}/clients`;
  if (/^clients\/[^/]+$/.test(rest) && rest !== "clients/form") {
    return `${root}/clients`;
  }
  if (/^submissions\/[^/]+/.test(rest)) return `${root}/clients`;
  if (/^rooms\/[^/]+/.test(rest)) return `${root}/clients`;

  const top = rest.split("/")[0];
  if (top === "clients" || top === "stats" || top === "settings" || top === "pages") {
    return "/sites";
  }
  if (rest.startsWith("editor")) return "/sites";

  return null;
}

export function homeMobileSwipeBackHref(pathname: string): string | null {
  const normalized =
    pathname.endsWith("/") && pathname.length > 1
      ? pathname.slice(0, -1)
      : pathname;
  if (normalized === "/sites") return null;
  if (normalized === "/account" || normalized === "/sites/deleted") {
    return "/sites";
  }
  if (normalized.startsWith("/sites/new") || normalized.startsWith("/sites/templates/")) {
    return "/sites";
  }
  return null;
}