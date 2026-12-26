import { newClientLinkToken } from "@/lib/client-links/token";

/** Short unguessable segment for room reply addresses (≥8 chars, [a-z2-7]). */
export function newReplyCode(): string {
  return newClientLinkToken().slice(0, 8);
}
