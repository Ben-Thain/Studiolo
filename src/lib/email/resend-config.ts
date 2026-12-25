import "server-only";

/** True when owner notification emails can be sent (prompt 12). */
export function isResendConfigured(): boolean {
  return !!(
    process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM?.trim()
  );
}
