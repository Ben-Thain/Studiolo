"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ClientRoomMessages } from "@/components/client-rooms/client-room-messages";
import { ROOM_COPY } from "@/lib/sites/copy";
import type {
  ClientRoomFileRow,
  ClientRoomLinkRow,
} from "@/lib/client-rooms/types";

export function DoneView({
  link,
  token,
  slug,
  handover,
  ownerName,
}: {
  link: ClientRoomLinkRow;
  token: string;
  slug: string;
  handover: ClientRoomFileRow[];
  ownerName: string;
}) {
  const [body, setBody] = useState("");
  const [name, setName] = useState(link.name);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [messageCount, setMessageCount] = useState<number | null>(null);

  async function openArchive() {
    const res = await fetch(
      `/api/client-room/${token}/messages?slug=${encodeURIComponent(slug)}`,
    );
    if (res.ok) {
      const json = (await res.json()) as { messages: unknown[] };
      setMessageCount(json.messages?.length ?? 0);
    }
    setArchiveOpen(true);
  }

  async function submitTestimonial() {
    setBusy(true);
    const res = await fetch(`/api/client-room/${token}/testimonial`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug, body, name }),
    });
    setBusy(false);
    if (res.ok) setSaved(true);
  }

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-medium uppercase tracking-wide text-ink-3">
          {ROOM_COPY.stageDone}
        </p>
        <h1 className="mt-1 text-2xl font-medium leading-8">{link.name}</h1>
        <p className="mt-2 text-xs text-ink-3">
          {ROOM_COPY.readOnlyHistory}
          {" · "}
          <button
            type="button"
            className="text-ink-2 underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            onClick={() => void openArchive()}
          >
            {ROOM_COPY.archivedMessages(messageCount ?? 0)}
          </button>
        </p>
      </header>

      {archiveOpen ? (
        <ClientRoomMessages
          token={token}
          slug={slug}
          ownerName={ownerName}
          readOnly
        />
      ) : null}

      <ClientRoomMessages token={token} slug={slug} ownerName={ownerName} />

      {handover.length ? (
        <section className="space-y-2">
          <h2 className="text-sm font-medium">{ROOM_COPY.handoverFiles}</h2>
          <ul className="text-sm">
            {handover.map((f) => (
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

      {!saved ? (
        <section className="space-y-3">
          <h2 className="text-sm font-medium">{ROOM_COPY.testimonial}</h2>
          <p className="text-sm text-ink-3">{ROOM_COPY.testimonialPrompt}</p>
          <textarea
            className="w-full rounded-control border border-line p-2 text-sm"
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <label className="block text-sm">
            {ROOM_COPY.yourName}
            <input
              className="mt-1 w-full rounded-control border border-line px-2 py-1"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <Button
            type="button"
            loading={busy}
            onClick={() => void submitTestimonial()}
          >
            Send
          </Button>
        </section>
      ) : (
        <p className="text-sm text-ink-2">Thank you.</p>
      )}
    </div>
  );
}
