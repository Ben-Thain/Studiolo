import {
  repliedLabel,
  viaLinkLabel,
  waitingDays,
  waitingLabel,
} from "./waiting";

export type SubmissionMetaInput = {
  created_at: string;
  replied_at: string | null;
  client_link_label: string | null;
  live_link_name?: string | null;
};

/** Grey inbox / detail meta fragments, status first, joined with · */
export function submissionMetaParts(row: SubmissionMetaInput): string[] {
  const parts: string[] = [];
  if (!row.replied_at) {
    const days = waitingDays(row.created_at);
    if (days !== null) parts.push(waitingLabel(days));
  } else {
    parts.push(repliedLabel(row.replied_at));
  }
  const viaName = (row.live_link_name ?? row.client_link_label)?.trim();
  if (viaName) parts.push(viaLinkLabel(viaName));
  return parts;
}

export function submissionMetaLine(row: SubmissionMetaInput): string | null {
  const parts = submissionMetaParts(row);
  return parts.length ? parts.join(" · ") : null;
}
