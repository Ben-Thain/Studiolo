/**
 * Strip quoted history and signatures from plain-text email replies.
 * Exported for unit tests (Gmail, Apple Mail, Outlook, iOS, non-English).
 */

const MARKERS: RegExp[] = [
  /^>.*$/m,
  /^On .+ wrote:\s*$/m,
  /^On .+,\s*$/m,
  /^[-]{2,}Original Message[-]{2,}\s*$/m,
  /^From: .+$/m,
  /^Le .+ a écrit\s*:\s*$/im,
  /^Am .+ schrieb\s*.+:\s*$/im,
  /^_{10,}\s*$/m,
];

export function stripEmailQuote(text: string): string {
  const normalized = text.replace(/\r\n/g, "\n");
  let cut = normalized.length;

  const onTwoLine = normalized.match(/\nOn .+,\s*\n.+wrote:\s*$/m);
  if (onTwoLine && onTwoLine.index !== undefined && onTwoLine.index < cut) {
    cut = onTwoLine.index;
  }

  for (const pattern of MARKERS) {
    const match = normalized.match(pattern);
    if (match && match.index !== undefined && match.index < cut) {
      cut = match.index;
    }
  }

  const dashSig = normalized.search(/\n--[ \t]?(\n|$)/);
  if (dashSig >= 0 && dashSig < cut) cut = dashSig;

  let out = normalized.slice(0, cut).trimEnd();
  if (!out.trim()) {
    out = normalized.trim();
  }
  return out.replace(/\n{3,}/g, "\n\n").trim();
}

export function htmlToPlainText(html: string): string {
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|h[1-6])>/gi, "\n\n")
    .replace(/<[^>]+>/g, "");
  text = text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
  return text.replace(/\n{3,}/g, "\n\n").trim();
}

export function clampMessageBody(body: string, max = 10_000): string {
  const trimmed = body.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 14).trimEnd()}… (shortened)`;
}
