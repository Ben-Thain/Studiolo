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
        <p className="text-xs font-medium uppercase tracking-wide text-ink-3">
          {ROOM_COPY.stageActive}
        </p>
        <h1 className="mt-1 text-2xl font-medium leading-8">{link.name}</h1>
      </header>

      {todos.length ? (
        <section>
          <h2 className="text-sm font-medium">{ROOM_COPY.todos}</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {todos.map((t) => (
              <li
                key={t.id}
                className={t.done ? "text-ink-3 line-through" : ""}
              >
                {t.label}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {current ? (
        <section className="space-y-3 rounded-control border border-line p-4">
          <h2 className="text-sm font-medium">{current.title}</h2>
          {current.note ? (
            <p className="text-sm leading-6 text-ink-2">{current.note}</p>
          ) : null}
          <ul className="text-sm">
            {files
              .filter((f) => f.deliverable_id === current.id)
              .map((f) => (
                <li key={f.id}>
                  <a
                    href={`/api/client-room/${token}/files/${f.id}?slug=${encodeURIComponent(slug)}`}
                  >
                    {f.file_name}
                  </a>
                </li>
              ))}
          </ul>
          <textarea
            className="w-full rounded-control border border-line p-2 text-sm"
            rows={3}
            placeholder="Optional note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              loading={busy}
              onClick={() => void respond("approve")}
            >
              {ROOM_COPY.approve}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              loading={busy}
              onClick={() => void respond("request-changes")}
            >
              {ROOM_COPY.requestChanges}
            </Button>
          </div>
        </section>
      ) : null}

      {files.filter((f) => f.kind === "shared").length ? (
        <section>
          <h2 className="text-sm font-medium">{ROOM_COPY.sharedFiles}</h2>
          <ul className="mt-2 text-sm">
            {files
              .filter((f) => f.kind === "shared")
              .map((f) => (
                <li key={f.id}>
                  <a
                    href={`/api/client-room/${token}/files/${f.id}?slug=${encodeURIComponent(slug)}`}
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
