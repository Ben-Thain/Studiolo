export const PRIVATE_NO_STORE = "private, no-store";

export function privateNoStoreHeaders(options?: {
  varyCookie?: boolean;
}): Record<string, string> {
  const headers: Record<string, string> = {
    "Cache-Control": PRIVATE_NO_STORE,
  };
  if (options?.varyCookie) headers.Vary = "Cookie";
  return headers;
}

export function applyPrivateNoStore(
  headers: Headers,
  options?: { varyCookie?: boolean },
): void {
  headers.set("Cache-Control", PRIVATE_NO_STORE);
  headers.delete("Vercel-Cache-Tag");
  if (options?.varyCookie) headers.set("Vary", "Cookie");
}
