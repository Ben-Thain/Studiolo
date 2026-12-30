"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { mobileListStagger, mobileTapRowClass } from "@/components/ui/mobile-ios-large-title";
import { listSubmissionRows } from "@/app/(app)/sites/[siteId]/actions/submissions";
import { LocalDate } from "@/components/home/local-date";
import { Button } from "@/components/ui/button";
import { siteClientEnquiryPath } from "@/lib/sites/client-routes";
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
}: {
  siteId: string;
  initialRows: SubmissionListRow[];
  linkNames?: Record<string, string>;
}) {
  const [rows, setRows] = useState(initialRows);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(initialRows.length >= 50);
  const reduce = useReducedMotion();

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
    return siteClientEnquiryPath(siteId, id);
  }

  return (
    <>
      <ul className="hidden min-[900px]:block">
        {rows.map((row) => {
          const unread = !row.read_at;
          return (
            <li key={row.id} className="border-b border-[#EBEBEF]">
              <Link
                href={rowHref(row.id)}
                className="flex min-h-14 items-start gap-3 py-4"
              >
                <span className="mt-2">
                  <UnreadDot unread={unread} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-[15px] leading-5 font-medium text-ink">
                      {row.name}
                    </span>
                    <span className="shrink-0 text-[13px] leading-5 text-ink-3 tabular-nums">
                      <LocalDate iso={row.created_at} format="day-month" />
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-[13px] leading-5 text-ink-3">
                    {previewMessage(row.message)}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <ul className="min-[900px]:hidden">
        {rows.map((row, index) => {
          const unread = !row.read_at;
          return (
            <motion.li
              key={row.id}
              className="border-b border-[#EBEBEF]"
              {...mobileListStagger(index, reduce, { listKey: "submissions" })}
            >
              <Link
                href={rowHref(row.id)}
                className={cn(
                  mobileTapRowClass,
                  "min-h-11 items-start gap-2 py-3",
                )}
              >
                <span className="mt-2">
                  <UnreadDot unread={unread} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-base leading-6 font-medium text-ink">
                      {row.name}
                    </span>
                    <span className="shrink-0 text-sm leading-5 text-ink-3 tabular-nums">
                      <LocalDate iso={row.created_at} format="day-month" />
                    </span>
                  </span>
                  <span className="mt-1 line-clamp-2 text-[13px] leading-5 text-ink-3">
                    {previewMessage(row.message)}
                  </span>
                </span>
              </Link>
            </motion.li>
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
    </>
  );
}
