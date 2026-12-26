import "server-only";

export async function sendResendEmail(input: {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
  headers?: Record<string, string>;
}): Promise<{ ok: true; messageId?: string } | { ok: false }> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return { ok: false as const };

  const payload: Record<string, unknown> = {
    from: input.from,
    to: [input.to],
    subject: input.subject,
    text: input.text,
    html: input.html,
    reply_to: input.replyTo,
  };
  if (input.headers && Object.keys(input.headers).length) {
    payload.headers = input.headers;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    console.error("resend failed", res.status);
    return { ok: false as const };
  }
  let messageId: string | undefined;
  try {
    const json = (await res.json()) as { id?: string };
    messageId = json.id;
  } catch {
    messageId = undefined;
  }
  return { ok: true as const, messageId };
}
