"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ClientRoomMessages } from "@/components/client-rooms/client-room-messages";
import { ROOM_COPY } from "@/lib/sites/copy";
import type {
  ClientRoomDeliverableRow,
  ClientRoomFileRow,
  ClientRoomLinkRow,
  ClientRoomTodoRow,
} from "@/lib/client-rooms/types";
import { cn } from "@/lib/utils";

const primarySpecular =
  "rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.14)]";

export function ActiveView({
  link,
  token,
  slug,
  todos,
  current,
  files,
  ownerName,
}: {
  link: ClientRoomLinkRow;
  token: string;
  slug: string;
  todos: ClientRoomTodoRow[];
  current: ClientRoomDeliverableRow | null;
  files: ClientRoomFileRow[];
  ownerName: string;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function respond(action: "approve" | "request-changes") {
    if (!current) return;
    setBusy(true);
    const path =
      action === "approve"
        ? `/api/client-room/${token}/approve`
        : `/api/client-room/${token}/request-changes`;
    await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        slug,
        deliverableId: current.id,
        note: note.trim() || undefined,
      }),
    });
    setBusy(false);
    window.location.reload();
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-medium leading-8 tracking-tight text-ink">
          {link.name}
        </h1>
      </header>

      {todos.length ? (
        <section className="rounded-[12px] border border-black/[0.06] bg-white px-4 py-4 sm:px-5">
          <h2 className="text-xs font-medium uppercase tracking-wide text-ink-3">
            {ROOM_COPY.todos}
          </h2>
          <ul className="mt-3 space-y-2 text-[15px] leading-6">
            {todos.map((t) => (
              <li
                key={t.id}
                className={cn(
                  "border-b border-black/[0.06] pb-2 last:border-0 last:pb-0",
                  t.done && "text-ink-3 line-through",
                )}
              >
                {t.label}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {current ? (
        <section className="space-y-4 rounded-[12px] border border-black/[0.06] bg-white px-4 py-4 sm:px-5">
          <h2 className="text-sm font-medium text-ink">{current.title}</h2>
          {current.note ? (
            <p className="text-sm leading-6 text-ink-2">{current.note}</p>
          ) : null}
          <ul className="space-y-1 text-sm">
            {files
              .filter((f) => f.deliverable_id === current.id)
              .map((f) => (
                <li key={f.id}>
                  <a
                    href={`/api/client-room/${token}/files/${f.id}?slug=${encodeURIComponent(slug)}`}
                    className="text-ink underline decoration-black/[0.12] underline-offset-2"
                  >
                    {f.file_name}
                  </a>
                </li>
              ))}
          </ul>
          <textarea
            className="w-full rounded-[10px] border-0 bg-[#F3F3F5] p-3 text-sm leading-6 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ink/20"
            rows={3}
            placeholder="Optional note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button
              type="button"
              size="block"
              className={cn("sm:w-auto", primarySpecular)}
              loading={busy}
              onClick={() => void respond("approve")}
            >
              {ROOM_COPY.approve}
            </Button>
            <Button
              type="button"
              size="block"
              variant="secondary"
              className="rounded-full border-black/[0.06] bg-[#F3F3F5] hover:bg-[#EFEFF1] sm:w-auto"
              loading={busy}
              onClick={() => void respond("request-changes")}
            >
              {ROOM_COPY.requestChanges}
            </Button>
          </div>
        </section>
      ) : null}

      {files.filter((f) => f.kind === "shared").length ? (
        <section className="rounded-[12px] border border-black/[0.06] bg-white px-4 py-4 sm:px-5">
          <h2 className="text-xs font-medium uppercase tracking-wide text-ink-3">
            {ROOM_COPY.sharedFiles}
          </h2>
          <ul className="mt-3 space-y-1 text-sm">
            {files
              .filter((f) => f.kind === "shared")
              .map((f) => (
                <li key={f.id}>
                  <a
                    href={`/api/client-room/${token}/files/${f.id}?slug=${encodeURIComponent(slug)}`}
                    className="text-ink underline decoration-black/[0.12] underline-offset-2"
                  >
                    {f.file_name}
                  </a>
                </li>
              ))}
          </ul>
        </section>
      ) : null}

      <ClientRoomMessages token={token} slug={slug} ownerName={ownerName} />
    </div>
  );
}