import "server-only";

import type { SubmissionAnswer } from "@/lib/forms/custom-questions";
import { sendResendEmail } from "@/lib/email/resend";
import { createAdminClient } from "@/lib/supabase/admin";

export async function sendSubmissionOwnerEmail(input: {
  ownerId: string;
  siteId: string;
  siteName: string;
  submissionId: string;
  visitorName: string;
  visitorEmail: string;
  message: string;
  answers: SubmissionAnswer[];
  pageTitle: string;
  clientLinkLabel: string | null;
}) {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim();
  if (!key || !from) return;

  const admin = createAdminClient();
  const profile = await admin
    .from("profiles")
    .select("notification_email")
    .eq("id", input.ownerId)
    .maybeSingle();
  let to = profile.data?.notification_email?.trim();
  if (!to) {
    const user = await admin.auth.admin.getUserById(input.ownerId);
    to = user.data.user?.email?.trim() ?? "";
  }
  if (!to) return;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? "";
  const detailUrl = `${appUrl}/sites/${input.siteId}/submissions/${input.submissionId}`;

  const lines = [
    `Name: ${input.visitorName}`,
    `Email: ${input.visitorEmail}`,
    "",
    input.message,
  ];
  for (const row of input.answers) {
    lines.push("", `${row.label}: ${row.value}`);
  }
  lines.push("", `Page: ${input.pageTitle}`);
  if (input.clientLinkLabel) {
    lines.push(`Via client link: ${input.clientLinkLabel}`);
  }
  lines.push("", detailUrl);

  const text = lines.join("\n");
  const htmlParts = [
    `<p><strong>Name:</strong> ${escapeHtml(input.visitorName)}</p>`,
    `<p><strong>Email:</strong> ${escapeHtml(input.visitorEmail)}</p>`,
    `<p>${escapeHtml(input.message).replace(/\n/g, "<br>")}</p>`,
  ];
  for (const row of input.answers) {
    htmlParts.push(
      `<p><strong>${escapeHtml(row.label)}:</strong> ${escapeHtml(row.value).replace(/\n/g, "<br>")}</p>`,
    );
  }
  htmlParts.push(`<p>Page: ${escapeHtml(input.pageTitle)}</p>`);
  if (input.clientLinkLabel) {
    htmlParts.push(
      `<p>Via client link: ${escapeHtml(input.clientLinkLabel)}</p>`,
    );
  }
  htmlParts.push(
    `<p><a href="${escapeHtml(detailUrl)}">Open in Studiolo</a></p>`,
  );

  await sendResendEmail({
    from,
    to,
    subject: `New message from ${input.visitorName} on ${input.siteName}`,
    text,
    html: htmlParts.join("\n"),
    replyTo: input.visitorEmail,
  });
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
