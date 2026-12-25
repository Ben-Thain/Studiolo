"use client";

import Link from "next/link";
import { useState } from "react";
import { listSubmissionRows } from "@/app/(app)/sites/[siteId]/actions/submissions";
import { LocalDate } from "@/components/home/local-date";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { submissionMetaLine } from "@/lib/forms/submission-meta";
import { SUBMISSIONS_COPY } from "@/lib/sites/copy";
import { cn } from "@/lib/utils";

export type SubmissionListRow = {
  id: string;
  name: string;
  email: string;
  message: string;
  created_at: string;
  read_at: string | null;
  replied_at: string | null;
  client_link_id: string | null;
  client_link_label: string | null;
};

function previewMessage(message: string): string {
  const oneLine = message.replace(/\s+/g, " ").trim();
  return oneLine.length > 120 ? `${oneLine.slice(0, 117)}…` : oneLine;
}

function metaFor(
  row: SubmissionListRow,
  linkNames: Record<string, string>,
): string | null {
  return submissionMetaLine({
    created_at: row.created_at,
    replied_at: row.replied_at,
    client_link_label: row.client_link_label,
    live_link_name: row.client_link_id
      ? (linkNames[row.client_link_id] ?? null)
      : null,
  });
}

function UnreadDot({ unread }: { unread: boolean }) {
  if (!unread) {
    return <span className="inline-block size-2 shrink-0" aria-hidden />;
  }
  return (
    <span
      className="inline-block size-2 shrink-0 rounded-full bg-ink"
      aria-label="Unread"
    />
  );
}

export function SubmissionsList({
  siteId,
  initialRows,
  linkNames,
}: {
  siteId: string;
  initialRows: SubmissionListRow[];
  linkNames: Record<string, string>;
}) {
  const [rows, setRows] = useState(initialRows);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialRows.length >= 50);

  async function loadMore() {
    if (loading || !hasMore) return;
    setLoading(true);
    try {
      const next = await listSubmissionRows(siteId, rows.length);
      setRows((prev) => [...prev, ...next]);
      if (next.length < 50) setHasMore(false);
    } finally {
      setLoading(false);
    }
  }

  function rowHref(id: string) {
    return `/sites/${siteId}/submissions/${id}`;
  }

  return (
    <>
      <table className="hidden w-full max-w-[944px] border-collapse min-[900px]:table">
        <thead>
          <tr className="h-10 border-b border-t border-line text-left text-xs leading-4 text-ink-3">
            <th className="font-normal">{SUBMISSIONS_COPY.from}</th>
            <th className="w-[160px] font-normal">
              {SUBMISSIONS_COPY.received}
            </th>
            <th className="w-8 font-normal">
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const meta = metaFor(row, linkNames);
            const unread = !row.read_at;
            return (
              <tr key={row.id} className="border-b border-line">
                <td className="py-3 pr-4">
                  <Link
                    href={rowHref(row.id)}
                    className="group flex min-h-14 items-start gap-3 hover:opacity-90"
                  >
                    <span className="mt-2">
                      <UnreadDot unread={unread} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm leading-5 font-medium text-ink">
                        {row.name}
                      </span>
                      <span className="mt-0.5 block truncate text-xs leading-4 text-ink-3">
                        {row.email}
                      </span>
                      <span className="mt-0.5 block truncate text-sm leading-5 text-ink-3">
                        {previewMessage(row.message)}
                      </span>
                      {meta ? (
                        <span className="mt-0.5 block truncate text-xs leading-4 text-ink-3">
                          {meta}
                        </span>
                      ) : null}
                    </span>
                  </Link>
                </td>
                <td className="py-3 text-sm leading-5 text-ink-3 tabular-nums">
                  <Link href={rowHref(row.id)} className="block">
                    <LocalDate iso={row.created_at} format="day-month" />
                  </Link>
                </td>
                <td className="py-3 pl-2">
                  <Link
                    href={rowHref(row.id)}
                    className="inline-flex size-8 items-center justify-center text-ink-3"
                    aria-label="View submission"
                  >
                    <Icon name="chevron-right" size={16} aria-hidden />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <ul className="max-w-[944px] border-t border-line min-[900px]:hidden">
        {rows.map((row) => {
          const meta = metaFor(row, linkNames);
          const unread = !row.read_at;
          return (
            <li key={row.id}>
              <Link
                href={rowHref(row.id)}
                className="flex min-h-16 items-start gap-3 border-b border-line py-3 pr-1 hover:bg-fill-hover"
              >
                <span className="mt-2">
                  <UnreadDot unread={unread} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base leading-6 font-medium text-ink">
                    {row.name}
                  </span>
                  <span className="mt-0.5 block truncate text-xs leading-4 text-ink-3">
                    {row.email}
                  </span>
                  <span className="mt-0.5 block truncate text-sm leading-5 text-ink-3">
                    {previewMessage(row.message)}
                  </span>
                  {meta ? (
                    <span className="mt-0.5 block truncate text-[13px] leading-5 text-ink-3">
                      {meta}
                    </span>
                  ) : null}
                </span>
                <span className="mt-1 shrink-0 text-sm leading-5 text-ink-3 tabular-nums">
                  <LocalDate iso={row.created_at} format="day-month" />
                </span>
                <Icon
                  name="chevron-right"
                  size={16}
                  className="mt-2 shrink-0 text-ink-3"
                />
              </Link>
            </li>
          );
        })}
      </ul>

      {hasMore ? (
        <div className="mt-4 max-w-[944px]">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={loading}
            onClick={() => void loadMore()}
          >
            {SUBMISSIONS_COPY.loadMore}
          </Button>
        </div>
      ) : null}

      <div
        className={cn(
          "mt-6 flex min-h-11 items-center border-t border-line pt-3 min-[900px]:hidden",
          rows.length === 0 && "mt-0 border-t-0 pt-0",
        )}
      >
        <Button
          variant="secondary"
          size="touch"
          className="w-full"
          href={`/sites/${siteId}/settings/contact-form`}
        >
          {SUBMISSIONS_COPY.formSettings}
        </Button>
      </div>
    </>
  );
}
