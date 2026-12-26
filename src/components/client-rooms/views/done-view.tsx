"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ClientRoomMessages } from "@/components/client-rooms/client-room-messages";
import { ROOM_COPY } from "@/lib/sites/copy";
import type {
  ClientRoomFileRow,
  ClientRoomLinkRow,
} from "@/lib/client-rooms/types";

const primarySpecular =
  "rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.14)]";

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
        <h1 className="text-2xl font-medium leading-8 tracking-tight text-ink">
          {link.name}
        </h1>
        <p className="mt-2 text-xs text-ink-3">
          {ROOM_COPY.readOnlyHistory}
          {" · "}
          <button
            type="button"
            className="text-ink-2 underline decoration-black/[0.12] underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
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
        <section className="rounded-[12px] border border-black/[0.06] bg-white px-4 py-4 sm:px-5">
          <h2 className="text-xs font-medium uppercase tracking-wide text-ink-3">
            {ROOM_COPY.handoverFiles}
          </h2>
          <ul className="mt-3 space-y-1 text-sm">
            {handover.map((f) => (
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

      {!saved ? (
        <section className="space-y-3 rounded-[12px] border border-black/[0.06] bg-white px-4 py-4 sm:px-5">
          <h2 className="text-sm font-medium text-ink">{ROOM_COPY.testimonial}</h2>
          <p className="text-sm text-ink-3">{ROOM_COPY.testimonialPrompt}</p>
          <textarea
            className="w-full rounded-[10px] border-0 bg-[#F3F3F5] p-3 text-sm leading-6 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ink/20"
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <label className="block text-sm text-ink">
            {ROOM_COPY.yourName}
            <input
              className="mt-2 w-full rounded-[10px] border-0 bg-[#F3F3F5] px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ink/20"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <Button
            type="button"
            size="block"
            className={primarySpecular}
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