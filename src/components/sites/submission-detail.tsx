"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  deleteSubmission,
  markSubmissionRead,
  setSubmissionReplied,
  touchRepliedOnMailto,
} from "@/app/(app)/sites/[siteId]/actions/submissions";
import { turnIntoRoom } from "@/app/(app)/sites/[siteId]/actions/client-rooms";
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
import { ClientLinkFormDialog } from "@/components/sites/client-link-form-dialog";
import { SiteBreadcrumbTail } from "@/components/sites/site-shell";
import { useSuppressSiteTabBar } from "@/components/sites/site-shell-chrome-context";
import { usePhoneViewport } from "@/hooks/use-phone-viewport";
import {
  siteClientRoomPath,
  siteClientsPath,
} from "@/lib/sites/client-routes";
import { PageColumn } from "@/components/ui/page-column";
import { ROOM_COPY, SUBMISSIONS_COPY, SITES_COPY } from "@/lib/sites/copy";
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
  linkActive: boolean;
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
  const [deleteSheetOpen, setDeleteSheetOpen] = useState(false);
  const [sendLinkOpen, setSendLinkOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const phone = usePhoneViewport();
  useSuppressSiteTabBar("enquiry-actions", phone);

  useEffect(() => {
    void markSubmissionRead(siteId, submission.id);
  }, [siteId, submission.id]);

  const metaInput: SubmissionMetaInput = {
    created_at: submission.created_at,
    replied_at: repliedAt,
    client_link_label: submission.client_link_label,
    live_link_name: submission.liveLinkName,
  };

  const metaParts = submissionMetaParts(metaInput);

  const displayLinkName =
    submission.liveLinkName ?? submission.client_link_label?.trim() ?? null;
  const viaLinkId =
    submission.client_link_id && submission.linkActive
      ? submission.client_link_id
      : null;
  const viaText = displayLinkName ? viaLinkLabel(displayLinkName) : null;

  async function onTurnIntoRoom() {
    setBusy(true);
    const result = await turnIntoRoom(siteId, submission.id);
    setBusy(false);
    if (!result.ok) {
      toast({ message: ROOM_COPY.failed, region: "site" });
      return;
    }
    router.push(siteClientRoomPath(siteId, result.data.linkId));
  }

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
    setDeleteSheetOpen(false);
    toast({ message: SUBMISSIONS_COPY.submissionDeleted, region: "site" });
    router.push(siteClientsPath(siteId));
    router.refresh();
  }

  function mailtoHref(): string {
    const subject = encodeURIComponent(`Re: Your message to ${siteName}`);
    return `mailto:${submission.email}?subject=${subject}`;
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
    <div className="flex shrink-0 flex-nowrap items-center gap-2">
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
        onClick={() => setSendLinkOpen(true)}
      >
        {SUBMISSIONS_COPY.sendClientLink}
      </Button>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={!siteLive}
        onClick={() => void onTurnIntoRoom()}
      >
        {ROOM_COPY.turnIntoRoom}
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

  const mobileStickyActions = (
    <>
      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-black/[0.06] bg-[#FFFFFF] px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] min-[900px]:hidden"
      >
        <div className="mx-auto flex max-w-[880px] flex-col gap-2">
          <Button
            type="button"
            size="touch"
            className="w-full"
            disabled={!siteLive}
            loading={busy}
            onClick={() => void onTurnIntoRoom()}
          >
            {ROOM_COPY.turnIntoRoom}
          </Button>
          <Button
            type="button"
            size="touch"
            className="w-full"
            href={mailtoHref()}
            icon={<Icon name="mail" size={16} aria-hidden />}
            onClick={onReplyEmail}
          >
            {SUBMISSIONS_COPY.replyByEmail}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="touch"
            className="w-full border-destructive/30 text-destructive"
            icon={<Icon name="trash" size={16} aria-hidden />}
            onClick={() => setDeleteSheetOpen(true)}
          >
            {SUBMISSIONS_COPY.delete}
          </Button>
        </div>
      </div>
      <Sheet
        open={deleteSheetOpen}
        onClose={() => setDeleteSheetOpen(false)}
        title={SUBMISSIONS_COPY.deleteTitle}
        meta={SUBMISSIONS_COPY.deleteBody}
      >
        <div className="mt-4 flex flex-col gap-2">
          <Button
            type="button"
            variant="secondary"
            size="touch"
            className="w-full"
            onClick={() => setDeleteSheetOpen(false)}
          >
            {SITES_COPY.cancel}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="touch"
            className="w-full"
            loading={busy}
            onClick={() => void confirmDelete()}
          >
            {SUBMISSIONS_COPY.delete}
          </Button>
        </div>
      </Sheet>
    </>
  );

  return (
    <PageColumn className="max-w-[880px]">
      <SiteBreadcrumbTail label={submission.name} />
      <Link
        href={siteClientsPath(siteId)}
        className="mb-2 inline-flex min-h-11 items-center gap-0.5 text-base leading-6 text-ink min-[900px]:hidden"
      >
        <Icon name="chevron-left" size={20} aria-hidden />
        {SUBMISSIONS_COPY.backToSubmissions}
      </Link>
      <article
        className={cn(
          "max-w-[640px] pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] min-[900px]:pb-0",
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl leading-8 font-semibold tracking-[-0.015em] text-ink">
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
                          href={siteClientRoomPath(siteId, viaLinkId)}
                          className="text-ink-2 underline underline-offset-[3px] decoration-ink-3"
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
          <div className="hidden min-[900px]:block">{actionsDesktop}</div>
        </div>

        {viaText && !viaLinkId ? (
          <p className="mt-2 text-sm leading-5 text-ink-3 min-[900px]:hidden">
            {viaText}
          </p>
        ) : null}

        <div className="my-6 border-t border-black/[0.06] min-[900px]:my-8" />

        <section aria-labelledby="submission-message">
          <h2 id="submission-message" className="sr-only">
            {SUBMISSIONS_COPY.message}
          </h2>
          <p className="text-base leading-[26px] whitespace-pre-line text-ink min-[900px]:leading-6">
            {submission.message}
          </p>
        </section>

        <div className="my-8 border-t border-black/[0.06]" />

        {submission.answers.length > 0 ? (
          <section aria-labelledby="submission-answers">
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
            <div className="my-8 border-t border-black/[0.06]" />
          </section>
        ) : null}

        <p className="text-xs leading-4 text-ink-3">
          {SUBMISSIONS_COPY.replyByEmailFootnote(submission.email)}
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

      </article>
      {mobileStickyActions}
      <ClientLinkFormDialog
        open={sendLinkOpen}
        onClose={() => setSendLinkOpen(false)}
        siteId={siteId}
        siteName={siteName}
        mode="create"
        dialogVariant="room"
        initialName={submission.name}
        initialEmail={submission.email}
        initialNote={submission.message}
        onSaved={() => setSendLinkOpen(false)}
      />
    </PageColumn>
  );
}
