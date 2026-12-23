"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  deleteSubmission,
  markSubmissionRead,
  setSubmissionReplied,
  touchRepliedOnMailto,
} from "@/app/(app)/sites/[siteId]/actions/submissions";
import { ClientLinkFormDialog } from "@/components/sites/client-link-form-dialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icons";
import { IconButton } from "@/components/ui/icon-button";
import { Menu } from "@/components/ui/menu";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import type { SubmissionAnswer } from "@/lib/forms/custom-questions";
import {
  submissionMetaParts,
  type SubmissionMetaInput,
} from "@/lib/forms/submission-meta";
import { viaLinkLabel } from "@/lib/forms/waiting";
import { SUBMISSIONS_COPY, SITES_COPY } from "@/lib/sites/copy";
import { LocalDate } from "@/components/home/local-date";

export type SubmissionDetailData = {
  id: string;
  name: string;
  email: string;
  message: string;
  created_at: string;
  replied_at: string | null;
  client_link_id: string | null;
  client_link_label: string | null;
  answers: SubmissionAnswer[];
  liveLinkName: string | null;
};

export function SubmissionDetail({
  siteId,
  siteName,
  siteLive,
  submission,
}: {
  siteId: string;
  siteName: string;
  siteLive: boolean;
  submission: SubmissionDetailData;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [repliedAt, setRepliedAt] = useState(submission.replied_at);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void markSubmissionRead(siteId, submission.id);
  }, [siteId, submission.id]);

  const metaInput: SubmissionMetaInput = {
    created_at: submission.created_at,
    replied_at: repliedAt,
    client_link_label: submission.client_link_label,
    live_link_name: submission.liveLinkName,
  };

  const metaParts = useMemo(
    () => submissionMetaParts(metaInput),
    [
      submission.created_at,
      repliedAt,
      submission.client_link_label,
      submission.liveLinkName,
    ],
  );

  const viaLinkId =
    submission.client_link_id && submission.liveLinkName
      ? submission.client_link_id
      : null;
  const viaText =
    submission.liveLinkName != null
      ? viaLinkLabel(submission.liveLinkName)
      : null;

  async function toggleReplied(next: boolean) {
    setBusy(true);
    const result = await setSubmissionReplied(siteId, submission.id, next);
    setBusy(false);
    if (!result.ok) return;
    const when = next ? new Date().toISOString() : null;
    setRepliedAt(when);
    router.refresh();
    toast({
      message: next
        ? SUBMISSIONS_COPY.markedReplied
        : SUBMISSIONS_COPY.markedNotReplied,
      region: "site",
      action: next
        ? {
            label: SUBMISSIONS_COPY.undo,
            onClick: () => void toggleReplied(false),
          }
        : undefined,
    });
  }

  async function confirmDelete() {
    setBusy(true);
    const result = await deleteSubmission(siteId, submission.id);
    setBusy(false);
    if (!result.ok) return;
    setDeleteOpen(false);
    toast({ message: SUBMISSIONS_COPY.submissionDeleted, region: "site" });
    router.push(`/sites/${siteId}/submissions`);
    router.refresh();
  }

  function mailtoHref(): string {
    const subject = encodeURIComponent(`Re: ${siteName}`);
    const body = encodeURIComponent(
      `\n\n—\n${submission.name} wrote:\n${submission.message}`,
    );
    return `mailto:${submission.email}?subject=${subject}&body=${body}`;
  }

  function onReplyEmail() {
    void touchRepliedOnMailto(siteId, submission.id).then((result) => {
      if (result.ok && !repliedAt) {
        setRepliedAt(new Date().toISOString());
        router.refresh();
      }
    });
  }

  const menuItems = [
    {
      id: "replied",
      label: repliedAt
        ? SUBMISSIONS_COPY.markNotReplied
        : SUBMISSIONS_COPY.markReplied,
      onSelect: () => void toggleReplied(!repliedAt),
    },
    {
      id: "delete",
      label: SUBMISSIONS_COPY.delete,
      destructive: true,
      onSelect: () => setDeleteOpen(true),
    },
  ];

  const actionsDesktop = (
    <div className="flex flex-wrap items-center gap-2">
      <Menu
        align="end"
        trigger={
          <IconButton
            label={SUBMISSIONS_COPY.submissionMenu(submission.name)}
            size="desktop"
            className="size-8"
            aria-busy={busy || undefined}
          >
            <Icon name="ellipsis" size={16} />
          </IconButton>
        }
        items={menuItems}
      />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={!siteLive}
        onClick={() => setLinkOpen(true)}
      >
        {SUBMISSIONS_COPY.sendClientLink}
      </Button>
      <Button
        type="button"
        size="sm"
        href={mailtoHref()}
        onClick={onReplyEmail}
      >
        {SUBMISSIONS_COPY.replyByEmail}
      </Button>
    </div>
  );

  const actionsPhone = (
    <>
      <div className="flex flex-col gap-2 min-[900px]:hidden">
        <Button
          type="button"
          variant="secondary"
          size="touch"
          className="w-full"
          disabled={!siteLive}
          onClick={() => setLinkOpen(true)}
        >
          {SUBMISSIONS_COPY.sendClientLink}
        </Button>
        <Button
          type="button"
          size="touch"
          className="w-full"
          href={mailtoHref()}
          onClick={onReplyEmail}
        >
          {SUBMISSIONS_COPY.replyByEmail}
        </Button>
        <button
          type="button"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-control border border-line bg-bg text-base font-medium text-ink"
          onClick={() => setMenuOpen(true)}
        >
          <Icon name="ellipsis" size={16} className="mr-2" />
          More
        </button>
      </div>
      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title={submission.name}>
        <ul className="mt-2 -mx-2">
          {menuItems.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={`flex min-h-11 w-full items-center px-2 text-left text-base leading-6 ${
                  item.destructive ? "text-destructive" : "text-ink"
                }`}
                onClick={() => {
                  setMenuOpen(false);
                  item.onSelect();
                }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );

  return (
    <article className="max-w-[640px]">
      <Link
        href={`/sites/${siteId}/submissions`}
        className="-ml-1 inline-flex min-h-11 items-center gap-1 rounded-control px-1 text-sm leading-5 text-ink-2 min-[900px]:min-h-8"
        data-sub-back=""
      >
        <Icon name="chevron-left" size={16} />
        {SUBMISSIONS_COPY.backToSubmissions}
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl leading-8 font-medium tracking-[-0.02em] text-ink">
            {submission.name}
          </h1>
          <p className="mt-1 text-sm leading-5 text-ink-3">
            {submission.email}
            {" · "}
            <LocalDate iso={submission.created_at} format="day-month" />
            {metaParts.length ? (
              <>
                {" · "}
                {metaParts.map((part, index) => (
                  <span key={`${part}-${index}`}>
                    {index > 0 ? " · " : null}
                    {viaLinkId && viaText && part === viaText ? (
                      <Link
                        href={`/sites/${siteId}/settings/client-links?link=${viaLinkId}`}
                        className="text-ink-2 underline"
                      >
                        {part}
                      </Link>
                    ) : (
                      part
                    )}
                  </span>
                ))}
              </>
            ) : null}
          </p>
        </div>
        <div className="hidden shrink-0 min-[900px]:block">{actionsDesktop}</div>
      </div>

      <div className="mt-6 min-[900px]:hidden">{actionsPhone}</div>

      <section className="mt-8" aria-labelledby="submission-message">
        <h2 id="submission-message" className="sr-only">
          {SUBMISSIONS_COPY.message}
        </h2>
        <p className="text-base leading-6 whitespace-pre-line text-ink">
          {submission.message}
        </p>
      </section>

      {submission.answers.length > 0 ? (
        <section className="mt-8" aria-labelledby="submission-answers">
          <h2
            id="submission-answers"
            className="text-sm leading-5 font-medium text-ink"
          >
            {SUBMISSIONS_COPY.answers}
          </h2>
          <dl className="mt-4 flex flex-col gap-4">
            {submission.answers.map((row) => (
              <div key={row.id}>
                <dt className="text-xs leading-4 font-medium text-ink-2">
                  {row.label}
                </dt>
                <dd className="mt-1 text-base leading-6 whitespace-pre-line text-ink">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      <p className="mt-8 text-xs leading-4 text-ink-3">
        {SUBMISSIONS_COPY.waitingFootnote}
      </p>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={SUBMISSIONS_COPY.deleteTitle}
        lead={SUBMISSIONS_COPY.deleteBody}
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setDeleteOpen(false)}
            >
              {SITES_COPY.cancel}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              loading={busy}
              onClick={() => void confirmDelete()}
            >
              {SUBMISSIONS_COPY.delete}
            </Button>
          </>
        }
      />

      <ClientLinkFormDialog
        open={linkOpen}
        onClose={() => setLinkOpen(false)}
        siteId={siteId}
        siteName={siteName}
        mode="create"
        initialName={submission.name}
        onSaved={() => router.refresh()}
      />
    </article>
  );
}