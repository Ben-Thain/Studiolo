import { createHash } from "crypto";
import { shouldCountPageView } from "@/lib/publish/page-view";

const BOT_UA =
  /bot|crawler|spider|slurp|preview|facebookexternalhit|slackbot|twitterbot|linkedinbot|whatsapp|telegram|discord|skypeuripreview|embedly|curl|wget|headless/i;

export function visitorHash(input: {
  ip: string;
  ua: string;
  linkId: string;
  day: string;
  salt: string;
}): string {
  const payload = [
    input.salt,
    input.day,
    input.linkId,
    input.ip,
    input.ua,
  ].join("|");
  return createHash("sha256").update(payload).digest("hex");
}

export function isCountableRequest(headers: {
  get(name: string): string | null;
}): boolean {
  if (!shouldCountPageView(headers)) return false;
  const ua = headers.get("user-agent") ?? "";
  if (BOT_UA.test(ua)) return false;
  return true;
}
