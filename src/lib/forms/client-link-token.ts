/** Read a client-link token from the browser path (/c/{token} or …/c/{token}). */
export function clientLinkTokenFromPathname(pathname: string): string | null {
  const match = pathname.match(/\/c\/([a-z2-7]{16})(?:\/|$)/);
  return match?.[1] ?? null;
}
