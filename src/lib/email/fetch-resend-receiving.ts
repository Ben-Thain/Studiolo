import "server-only";

export type ResendReceivingEmail = {
  text?: string | null;
  html?: string | null;
  headers?: Record<string, string | string[]>;
  message_id?: string | null;
};

/** Fetch full body from Resend Receiving API when webhook payload omits text/html. */
export async function fetchResendReceivingEmail(
  emailId: string,
): Promise<ResendReceivingEmail | null> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key || !emailId.trim()) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`,
      {
        headers: { Authorization: `Bearer ${key}` },
        signal: controller.signal,
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as ResendReceivingEmail & {
      headers?: Record<string, string | string[]>;
    };
    return {
      text: json.text ?? null,
      html: json.html ?? null,
      headers: json.headers,
      message_id: json.message_id ?? null,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}