const encoder = new TextEncoder();

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlDecode(value: string): Uint8Array | null {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const pad =
    padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  try {
    const binary = atob(padded + pad);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function hmacSha256B64(secret: string, message: string): Promise<string> {
  const key = await importHmacKey(secret);
  const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return base64UrlEncode(new Uint8Array(sig));
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Cookie name: first 8 characters of the site UUID (with hyphens). */
export function gateCookieName(siteId: string): string {
  return `sl_gate_${siteId.slice(0, 8)}`;
}

export function gateCookieMaxAgeSeconds(): number {
  return 30 * 24 * 60 * 60;
}

export async function signGateCookieValue(
  siteId: string,
  gateVersion: number,
  expUnix: number,
  secret: string,
): Promise<string> {
  const payload = `${siteId}.${gateVersion}.${expUnix}`;
  const payloadB64 = base64UrlEncode(encoder.encode(payload));
  const sig = await hmacSha256B64(secret, payloadB64);
  return `${payloadB64}.${sig}`;
}

export async function verifyGateCookieValue(
  value: string,
  siteId: string,
  gateVersion: number,
  secret: string,
  nowUnix = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  const dot = value.indexOf(".");
  if (dot <= 0) return false;
  const payloadB64 = value.slice(0, dot);
  const sig = value.slice(dot + 1);
  if (!sig) return false;
  const expected = await hmacSha256B64(secret, payloadB64);
  if (!timingSafeEqual(sig, expected)) return false;
  const decoded = base64UrlDecode(payloadB64);
  if (!decoded) return false;
  const payload = new TextDecoder().decode(decoded);
  const parts = payload.split(".");
  if (parts.length !== 3) return false;
  const [id, ver, exp] = parts;
  if (id !== siteId) return false;
  if (Number(ver) !== gateVersion) return false;
  if (!Number.isFinite(Number(exp)) || Number(exp) < nowUnix) return false;
  return true;
}

export function readGateCookieFromHeader(
  cookieHeader: string | null,
  siteId: string,
): string | null {
  if (!cookieHeader) return null;
  const name = gateCookieName(siteId);
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(`${name}=`)) continue;
    return trimmed.slice(name.length + 1);
  }
  return null;
}
