import { randomBytes } from "crypto";

const B32 = "abcdefghijklmnopqrstuvwxyz234567";

export const CLIENT_LINK_TOKEN_RE = /^[a-z2-7]{16,}$/;

export function isClientLinkToken(value: string): boolean {
  return CLIENT_LINK_TOKEN_RE.test(value);
}

/** 80 bits → 16 lowercase base32 characters. */
export function newClientLinkToken(): string {
  const bytes = randomBytes(10);
  let bits = 0;
  let value = 0;
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    value = (value << 8) | bytes[i]!;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      out += B32[(value >>> bits) & 31];
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out.slice(0, 16);
}
