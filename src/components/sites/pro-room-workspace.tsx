"use client";

import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { usePhoneViewport } from "@/hooks/use-phone-viewport";
import { IOS_TAB_SPRING, iosTapHaptic } from "@/lib/motion/ios";
import {
  addRoomDeliverable,
  addRoomTodo,
  deleteRoomFile,
  deleteRoomTodo,
  setCurrentDeliverable,
  setRoomStage,
  toggleRoomTodo,
  updateRoomPitchFields,
  uploadRoomFile,
} from "@/app/(app)/sites/[siteId]/actions/client-rooms";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { CopyField } from "@/components/ui/copy-field";
import { useToast } from "@/components/ui/toast";
import { roomStatusPill } from "@/lib/client-rooms/list-status";
import type { ClientRoomWorkspace } from "@/lib/client-rooms/types";
import { ROOM_COPY, SUBMISSIONS_COPY } from "@/lib/sites/copy";
import { ProRoomMessages } from "@/components/sites/pro-room-messages";
import { SiteBreadcrumbTail } from "@/components/sites/site-shell";
import { siteClientsPath } from "@/lib/sites/client-routes";
import Link from "next/link";
import { cn } from "@/lib/utils";

export type ProRoomWorkspaceLayout = "page" | "shell-details" | "shell-messages";

export function ProRoomWorkspace({
  siteId,
  workspace,
  emailConfigured,
  layout = "page",
}: {
  siteId: string;
  workspace: ClientRoomWorkspace;
  emailConfigured: boolean;
  layout?: ProRoomWorkspaceLayout;
}) {
  const { link, todos, deliverables, files, messages, url } = workspace;
  const router = useRouter();
  const { toast } = useToast();
  const pill = roomStatusPill(link.stage, link.active);
  const [busy, setBusy] = useState(false);
  const [proposal, setProposal] = useState(link.proposal_summary ?? "");
  const [priceText, setPriceText] = useState(link.price_text ?? "");
  const [paymentUrl, setPaymentUrl] = useState(link.stripe_url ?? "");
  const [bookingUrl, setBookingUrl] = useState(link.booking_url ?? "");
  const [phone, setPhone] = useState(link.phone ?? "");
  const [whatsapp, setWhatsapp] = useState(link.whatsapp ?? "");
  const [notes, setNotes] = useState(link.reference_notes ?? "");
  const [todoDraft, setTodoDraft] = useState("");
  const [deliverableDraft, setDeliverableDraft] = useState("");

  async function savePitch() {
    setBusy(true);
    const result = await updateRoomPitchFields(siteId, link.id, {
      proposalSummary: proposal,
      priceText,
      paymentUrl,
      bookingUrl,
      phone,
      whatsapp,
      referenceNotes: notes,
      projectLabel: link.project_label,
      clientEmail: link.client_email,
    });
    setBusy(false);
    if (!result.ok) {
      toast({ message: ROOM_COPY.failed, region: "site" });
      return;
    }
    toast({ message: ROOM_COPY.saved, region: "site" });
    router.refresh();
  }

  async function changeStage(stage: "pitch" | "active" | "done") {
    setBusy(true);
    const result = await setRoomStage(siteId, link.id, stage);
    setBusy(false);
    if (!result.ok) {
      toast({ message: ROOM_COPY.failed, region: "site" });
      return;
    }
    router.refresh();
  }

  const current = deliverables.find((d) => d.is_current);

  if (layout === "shell-messages") {
    return (
      <ProRoomMessages
        siteId={siteId}
        linkId={link.id}
        clientName={link.name}
        projectLabel={link.project_label}
        clientEmail={link.client_email}
        replyCode={link.reply_code}
        messages={messages}
        emailConfigured={emailConfigured}
        embedded
      />
    );
  }

  const detailsBody = (
    <div className="min-w-0 space-y-8">
          <header className="space-y-3">
            {layout === "page" ? (
              <h1 className="text-xl font-medium leading-7 text-ink">
                {link.name}
              </h1>
            ) : (
              <h1 className="text-[15px] font-medium leading-6 text-ink">
                {link.name}
              </h1>
            )}
            {layout === "page" ? (
              <p className="inline-flex items-center gap-2 text-[13px] text-ink-2">
                <span className={cn("size-2 rounded-full", pill.dotClass)} />
                {pill.label}
              </p>
            ) : null}
            <StageSwitcher
              stage={link.stage}
              busy={busy}
              onChange={(stage) => void changeStage(stage)}
            />
            <CopyField label="Client link" value={url} />
          </header>

          <section className="space-y-4">
            <SectionTitle title={ROOM_COPY.proposal} />
            <Field label={ROOM_COPY.proposalSummary}>
              <Textarea
                recessed
                value={proposal}
                onChange={(e) => setProposal(e.target.value)}
                rows={4}
              />
            </Field>
            <Field label={ROOM_COPY.price}>
              <Input
                recessed
                value={priceText}
                onChange={(e) => setPriceText(e.target.value)}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={ROOM_COPY.paymentLink}>
                <Input
                  recessed
                  value={paymentUrl}
                  onChange={(e) => setPaymentUrl(e.target.value)}
                />
              </Field>
              <Field label={ROOM_COPY.booking}>
                <Input
                  recessed
                  value={bookingUrl}
                  onChange={(e) => setBookingUrl(e.target.value)}
                />
              </Field>
              <Field label={ROOM_COPY.phone}>
                <Input
                  recessed
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="tel:+44…"
                />
              </Field>
              <Field label={ROOM_COPY.whatsapp}>
                <Input
                  recessed
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="https://wa.me/…"
                />
              </Field>
            </div>
            <Field
              label={ROOM_COPY.referenceNotes}
              hint={ROOM_COPY.referenceNotesHint}
            >
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
              />
            </Field>
            <Button
              type="button"
              size="sm"
              className="rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.14)]"
              loading={busy}
              onClick={() => void savePitch()}
            >
              {ROOM_COPY.saveChanges}
            </Button>
          </section>

          {link.stage !== "pitch" ? (
            <section className="space-y-3">
              <SectionTitle title={ROOM_COPY.todos} />
              <ul className="space-y-2">
                {todos.map((todo) => (
                  <li key={todo.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={todo.done}
                      onChange={(e) =>
                        void toggleRoomTodo(
                          siteId,
                          link.id,
                          todo.id,
                          e.target.checked,
                        ).then(() => router.refresh())
                      }
                    />
                    <span
                      className={cn(todo.done && "text-ink-3 line-through")}
                    >
                      {todo.label}
                    </span>
                    <button
                      type="button"
                      className="ml-auto text-ink-3 hover:text-ink"
                      onClick={() =>
                        void deleteRoomTodo(siteId, link.id, todo.id).then(() =>
                          router.refresh(),
                        )
                      }
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </li>
                ))}
              </ul>
              <DraftAddRow
                draft={todoDraft}
                onDraft={setTodoDraft}
                onAdd={async () => {
                  if (!todoDraft.trim()) return;
                  await addRoomTodo(siteId, link.id, todoDraft);
                  setTodoDraft("");
                  router.refresh();
                }}
              />
            </section>
          ) : null}

          {link.stage === "active" || link.stage === "done" ? (
            <section className="space-y-3">
              <SectionTitle title={ROOM_COPY.deliverables} />
              {deliverables.map((d) => (
                <div
                  key={d.id}
                  className={cn(
                    "rounded-control border border-line px-3 py-2 text-sm",
                    d.is_current && "border-ink bg-fill",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{d.title}</span>
                    {!d.is_current ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          void setCurrentDeliverable(
                            siteId,
                            link.id,
                            d.id,
                          ).then(() => router.refresh())
                        }
                      >
                        {ROOM_COPY.setCurrent}
                      </Button>
                    ) : (
                      <span className="text-xs text-ink-3">{d.status}</span>
                    )}
                  </div>
                </div>
              ))}
              <DraftAddRow
                draft={deliverableDraft}
                onDraft={setDeliverableDraft}
                onAdd={async () => {
                  if (!deliverableDraft.trim()) return;
                  await addRoomDeliverable(siteId, link.id, deliverableDraft);
                  setDeliverableDraft("");
                  router.refresh();
                }}
                placeholder={ROOM_COPY.addDeliverable}
              />
              {current ? (
                <FileUploadRow
                  siteId={siteId}
                  linkId={link.id}
                  kind="deliverable"
                  deliverableId={current.id}
                  onDone={() => router.refresh()}
                />
              ) : null}
            </section>
          ) : null}

          <section className="space-y-2">
            <SectionTitle title={ROOM_COPY.sharedFiles} />
            <FileList
              files={files.filter((f) => f.kind === "shared")}
              onDelete={(id) =>
                void deleteRoomFile(siteId, link.id, id).then(() =>
                  router.refresh(),
                )
              }
            />
            <FileUploadRow
              siteId={siteId}
              linkId={link.id}
              kind="shared"
              onDone={() => router.refresh()}
            />
          </section>

          {link.stage === "done" ? (
            <section className="space-y-2">
              <SectionTitle title={ROOM_COPY.handoverFiles} />
              <FileList
                files={files.filter((f) => f.kind === "handover")}
                onDelete={(id) =>
                  void deleteRoomFile(siteId, link.id, id).then(() =>
                    router.refresh(),
                  )
                }
              />
              <FileUploadRow
                siteId={siteId}
                linkId={link.id}
                kind="handover"
                onDone={() => router.refresh()}
              />
            </section>
          ) : null}
    </div>
  );

  if (layout === "shell-details") {
    return detailsBody;
  }

  return (
    <>
      <SiteBreadcrumbTail label={link.name} />
      <Link
        href={siteClientsPath(siteId)}
        className="mb-2 inline-flex min-h-11 items-center gap-0.5 text-base leading-6 text-ink min-[900px]:hidden"
      >
        <Icon name="chevron-left" size={20} aria-hidden />
        {SUBMISSIONS_COPY.backToSubmissions}
      </Link>
      <div className="grid max-w-[1200px] gap-10 min-[900px]:grid-cols-[minmax(0,1fr)_280px]">
        {detailsBody}
        <ProRoomMessages
          siteId={siteId}
          linkId={link.id}
          clientName={link.name}
          projectLabel={link.project_label}
          clientEmail={link.client_email}
          replyCode={link.reply_code}
          messages={messages}
          emailConfigured={emailConfigured}
        />
      </div>
    </>
  );
}

function StageSwitcher({
  stage,
  busy,
  onChange,
}: {
  stage: "pitch" | "active" | "done";
  busy: boolean;
  onChange: (stage: "pitch" | "active" | "done") => void;
}) {
  const phone = usePhoneViewport();
  const reduce = useReducedMotion();
  return (
    <div
      className="relative inline-flex max-w-full items-center rounded-full bg-[#F3F3F5] p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]"
      role="group"
      aria-label="Room stage"
    >
      {(["pitch", "active", "done"] as const).map((item) => {
        const label =
          item === "pitch"
            ? ROOM_COPY.stagePitch
            : item === "active"
              ? ROOM_COPY.stageActive
              : ROOM_COPY.stageDone;
        const selected = stage === item;
        return (
          <button
            key={item}
            type="button"
            disabled={busy}
            aria-current={selected ? "step" : undefined}
            className={cn(
              "pressable relative z-[1] min-h-8 rounded-full px-3 py-1 text-[13px] font-medium transition-colors touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
              selected && !phone
                ? "bg-[#111111] text-white shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.14)]"
                : selected
                  ? "text-white"
                  : "text-[#525252] hover:text-[#0A0A0A]",
            )}
            onClick={() => {
              iosTapHaptic(6);
              onChange(item);
            }}
          >
            {phone && selected && !reduce ? (
              <motion.span
                layoutId="room-stage-pill"
                className="absolute inset-0 rounded-full bg-[#111111] shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.14)]"
                transition={IOS_TAB_SPRING}
              />
            ) : null}
            <span className="relative z-[1]">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

function SectionTitle({ title }: { title: string }) {
  return <h2 className="text-sm font-medium leading-5 text-ink">{title}</h2>;
}

function DraftAddRow({
  draft,
  onDraft,
  onAdd,
  placeholder = ROOM_COPY.addTodo,
}: {
  draft: string;
  onDraft: (v: string) => void;
  onAdd: () => Promise<void>;
  placeholder?: string;
}) {
  return (
    <div className="flex items-center gap-2 border-t border-black/[0.06] pt-3">
      <Input
        recessed
        value={draft}
        onChange={(e) => onDraft(e.target.value)}
        placeholder={placeholder}
        className="min-w-0 flex-1"
      />
      <button
        type="button"
        className="shrink-0 text-[13px] font-medium text-ink-2 hover:text-ink"
        onClick={() => void onAdd()}
      >
        + Add
      </button>
    </div>
  );
}

function FileList({
  files,
  onDelete,
}: {
  files: ClientRoomWorkspace["files"];
  onDelete: (id: string) => void;
}) {
  if (!files.length) return <p className="text-sm text-ink-3">No files yet.</p>;
  return (
    <ul className="space-y-1 text-sm">
      {files.map((f) => (
        <li key={f.id} className="flex items-center justify-between gap-2">
          <span>{f.file_name}</span>
          <button
            type="button"
            className="text-ink-3 hover:text-ink"
            onClick={() => onDelete(f.id)}
          >
            <Icon name="trash" size={14} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function FileUploadRow({
  siteId,
  linkId,
  kind,
  deliverableId,
  onDone,
}: {
  siteId: string;
  linkId: string;
  kind: "deliverable" | "shared" | "handover";
  deliverableId?: string;
  onDone: () => void;
}) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink-2 hover:text-ink">
      <Icon name="plus" size={16} />
      {ROOM_COPY.upload}
      <input
        type="file"
        className="sr-only"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          await uploadRoomFile(siteId, linkId, kind, file, deliverableId);
          onDone();
        }}
      />
    </label>
  );
}
