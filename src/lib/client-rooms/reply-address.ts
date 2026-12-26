import { deriveSlug } from "@/lib/sites/slug";

const REPLY_DOMAIN_DEFAULT = "reply.studiolo.page";
const SLUG_MAX = 24;

export function replyDomain(): string {
  return process.env.REPLY_DOMAIN?.trim() || REPLY_DOMAIN_DEFAULT;
}

/** Slug for the local part of the reply address (≤24 chars). */
export function roomEmailSlug(clientName: string): string {
  let slug = deriveSlug(clientName).slice(0, SLUG_MAX).replace(/-+$/g, "");
  if (!slug) slug = "room";
  return slug;
}

export function roomReplyAddress(
  clientName: string,
  replyCode: string,
): string {
  const local = `${roomEmailSlug(clientName)}-${replyCode}`;
  return `${local}@${replyDomain()}`;
}

/** Extract reply_code from a recipient local part or full address. */
export function replyCodeFromRecipient(recipient: string): string | null {
  const trimmed = recipient.trim().toLowerCase();
  const at = trimmed.indexOf("@");
  const local = at >= 0 ? trimmed.slice(0, at) : trimmed;
  const dash = local.lastIndexOf("-");
  if (dash < 0) return null;
  const code = local.slice(dash + 1);
  if (!/^[a-z2-7]{8,32}$/.test(code)) return null;
  return code;
}
