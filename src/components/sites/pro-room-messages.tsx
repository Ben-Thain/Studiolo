"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  acceptUnverifiedMessage,
  dismissUnverifiedMessage,
  retryProRoomMessage,
  sendProRoomMessage,
} from "@/app/(app)/sites/[siteId]/actions/room-messages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { roomReplyAddress } from "@/lib/client-rooms/reply-address";
import type { ClientRoomMessageRow } from "@/lib/client-rooms/types";
import { formatLastEdited } from "@/lib/dates";
import { ROOM_COPY } from "@/lib/sites/copy";
import { cn } from "@/lib/utils";

export function ProRoomMessages({
  siteId,
  linkId,
  clientName,
  projectLabel,
  clientEmail,
  replyCode,
  messages: initial,
  emailConfigured,
  embedded = false,
}: {
  siteId: string;
  linkId: string;
  clientName: string;
  projectLabel: string | null;
  clientEmail: string | null;
  replyCode: string;
  messages: ClientRoomMessageRow[];
  emailConfigured: boolean;
  embedded?: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [draft, setDraft] = useState("");
  const [emailDraft, setEmailDraft] = useState(clientEmail ?? "");
  const [busy, setBusy] = useState(false);
  const [showEarlier, setShowEarlier] = useState(false);
  const replyAddress = roomReplyAddress(clientName, replyCode);

  useEffect(() => {
    const id = window.setInterval(() => router.refresh(), 30_000);
    return () => window.clearInterval(id);
  }, [router]);

  const visible = useMemo(() => {
    if (showEarlier || initial.length <= 50) return initial;
    return initial.slice(-50);
  }, [initial, showEarlier]);

  const hiddenCount = initial.length - visible.length;

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(replyAddress);
      toast({ message: ROOM_COPY.addressCopied, region: "site" });
    } catch {
      toast({ message: ROOM_COPY.failed, region: "site" });
    }
  }

  async function send() {
    setBusy(true);
    const result = await sendProRoomMessage(
      siteId,
      linkId,
      draft,
      emailDraft.trim() || undefined,
    );
    setBusy(false);
    if (!result.ok) {
      if (result.code === "client_email_required") {
        toast({ message: ROOM_COPY.clientEmailRequired, region: "site" });
        return;
      }
      toast({ message: ROOM_COPY.failed, region: "site" });
      return;
    }
    if (!result.data.emailConfigured) {
      toast({ message: ROOM_COPY.emailNotConfigured, region: "site" });
    }
    setDraft("");
    router.refresh();
  }

  const header = (
    <div className={cn(embedded ? "px-4 pt-4" : "")}>
      <h2 className="text-sm font-medium leading-5 text-ink">
        {ROOM_COPY.messagesTitle}
      </h2>
      <p className="mt-1 text-xs leading-4 text-ink-3">
        {ROOM_COPY.messagesCount(initial.filter((m) => m.verified).length)}
      </p>
      <p className="mt-2 text-xs leading-5 text-ink-3">
        {ROOM_COPY.messagesHelpPrefix}{" "}
        <button
          type="button"
          className="max-w-full truncate text-left text-ink-2 underline decoration-line underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          title={replyAddress}
          onClick={() => void copyAddress()}
        >
          {replyAddress}
        </button>{" "}
        {ROOM_COPY.messagesHelpSuffix}
      </p>
    </div>
  );

  const thread = (
    <ul className={cn("space-y-3", embedded && "px-4")}>
      {hiddenCount > 0 ? (
        <li>
          <button
            type="button"
            className="text-xs text-ink-2 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            onClick={() => setShowEarlier(true)}
          >
            {ROOM_COPY.showEarlier(hiddenCount)}
          </button>
        </li>
      ) : null}
      {visible.map((msg) => (
        <MessageCard
          key={msg.id}
          msg={msg}
          clientName={clientName}
          projectLabel={projectLabel}
          onRetry={() =>
            void retryProRoomMessage(siteId, linkId, msg.id).then(() =>
              router.refresh(),
            )
          }
          onAccept={() =>
            void acceptUnverifiedMessage(siteId, linkId, msg.id).then(() =>
              router.refresh(),
            )
          }
          onDismiss={() =>
            void dismissUnverifiedMessage(siteId, linkId, msg.id).then(() =>
              router.refresh(),
            )
          }
        />
      ))}
    </ul>
  );

  const composer = (
    <div className="space-y-2">
      {!clientEmail && !emailDraft.trim() ? (
        <label className="block text-xs text-ink-2">
          {ROOM_COPY.clientEmailLabel}
          <Input
            recessed
            type="email"
            className="mt-1"
            value={emailDraft}
            onChange={(e) => setEmailDraft(e.target.value)}
            placeholder="clara@example.com"
          />
        </label>
      ) : (
        <p
          className="truncate text-xs text-ink-3"
          title={emailDraft || clientEmail || ""}
        >
          {ROOM_COPY.toClient(emailDraft || clientEmail || "")}
        </p>
      )}
      <textarea
        rows={embedded ? 2 : 4}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={ROOM_COPY.proComposerPlaceholder(
          emailDraft || clientEmail || "your client",
        )}
        className="w-full rounded-[10px] border-0 bg-[#F3F3F5] px-3 py-2 text-base leading-6 min-[900px]:text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ink/20"
      />
      {!embedded ? (
        <p className="text-xs text-ink-3">{ROOM_COPY.proComposerHint}</p>
      ) : null}
      {!emailConfigured ? (
        <p className="text-xs text-ink-3">{ROOM_COPY.emailNotConfigured}</p>
      ) : null}
      <Button
        type="button"
        size={embedded ? "touch" : "sm"}
        className={cn(
          "min-h-11 w-full",
          !embedded && "min-[1100px]:w-auto",
        )}
        loading={busy}
        onClick={() => void send()}
      >
        {ROOM_COPY.sendEmail}
      </Button>
    </div>
  );

  if (embedded) {
    return (
      <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {header}
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-3">
          {thread}
        </div>
        <div className="shrink-0 border-t border-black/[0.06] bg-[#FFFFFF] px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3">
          {composer}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4 min-[1100px]:sticky min-[1100px]:top-24">
      {header}
      {thread}
      <div className="space-y-2 border-t border-black/[0.06] pt-4">
        {composer}
      </div>
    </section>
  );
}

function MessageCard({
  msg,
  clientName,
  projectLabel,
  onRetry,
  onAccept,
  onDismiss,
}: {
  msg: ClientRoomMessageRow;
  clientName: string;
  projectLabel: string | null;
  onRetry: () => void;
  onAccept: () => void;
  onDismiss: () => void;
}) {
  const when = formatLastEdited(new Date(msg.created_at));
  const isClient = msg.author === "client";
  const viaEmail = msg.source === "email";

  if (!msg.verified) {
    return (
      <li className="rounded-[9px] border border-line bg-fill p-3 text-sm">
        <p className="font-medium text-ink">
          {ROOM_COPY.unverifiedFrom(msg.sender_email ?? "unknown")}
        </p>
        <p className="mt-2 whitespace-pre-wrap text-ink-2">{msg.body}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={onAccept}
          >
            {ROOM_COPY.addToThread}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={onDismiss}>
            {ROOM_COPY.dismiss}
          </Button>
        </div>
      </li>
    );
  }

  return (
    <li
      className={cn(
        "rounded-[9px] border border-line p-3 text-sm",
        isClient && "bg-surface-2",
      )}
    >
      <div className="flex items-start justify-between gap-2 text-xs">
        <p className="font-medium text-ink">
          {isClient ? (
            <>
              {clientName}
              {projectLabel ? ` · ${projectLabel}` : ""}
              {viaEmail ? (
                <span className="font-normal text-ink-3"> · via email</span>
              ) : null}
            </>
          ) : (
            ROOM_COPY.youStudio
          )}
        </p>
        <span className="shrink-0 tabular text-ink-3">{when}</span>
      </div>
      <p className="mt-2 whitespace-pre-wrap leading-6 text-ink-2">
        {msg.body}
      </p>
      {msg.author === "pro" && msg.delivery_status === "failed" ? (
        <p className="mt-2 text-xs text-ink-3">
          {ROOM_COPY.notSent}{" "}
          <button
            type="button"
            className="text-ink underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            onClick={onRetry}
          >
            {ROOM_COPY.retry}
          </button>
        </p>
      ) : null}
    </li>
  );
}
