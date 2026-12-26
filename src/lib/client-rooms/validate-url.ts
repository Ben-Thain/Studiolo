const HTTPS = /^https:\/\/.+/i;

export function validateHttpsUrl(raw: string | null | undefined): boolean {
  const value = raw?.trim();
  if (!value) return true;
  if (value.length < 8 || value.length > 300) return false;
  return HTTPS.test(value);
}

export function validatePhoneLink(raw: string | null | undefined): boolean {
  const value = raw?.trim();
  if (!value) return true;
  if (value.length < 3 || value.length > 300) return false;
  const lower = value.toLowerCase();
  return lower.startsWith("tel:") || lower.startsWith("https://wa.me/");
}

export function normaliseOptionalUrl(
  raw: string | null | undefined,
): string | null {
  const value = raw?.trim();
  return value && value.length > 0 ? value : null;
}