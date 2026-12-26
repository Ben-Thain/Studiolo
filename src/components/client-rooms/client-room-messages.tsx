"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatLastEdited } from "@/lib/dates";
import { ROOM_COPY } from "@/lib/sites/copy";
import { cn } from "@/lib/utils";

type Msg = {
  id: string;
  author: "pro" | "client";
  source: string;
  body: string;
  created_at: string;
};

export function ClientRoomMessages({
  token,
  slug,
  ownerName,
  readOnly,
}: {
  token: string;
  slug: string;
  ownerName: string;
  readOnly?: boolean;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const res = await fetch(
      `/api/client-room/${token}/messages?slug=${encodeURIComponent(slug)}`,
    );
    if (!res.ok) return;
    const json = (await res.json()) as { messages: Msg[] };
    setMessages(json.messages ?? []);
  }

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      const res = await fetch(
        `/api/client-room/${token}/messages?slug=${encodeURIComponent(slug)}`,
      );
      if (!res.ok || cancelled) return;
      const json = (await res.json()) as { messages: Msg[] };
      if (!cancelled) setMessages(json.messages ?? []);
    };
    void run();
    const id = window.setInterval(() => void run(), 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [token, slug]);

  async function send() {
    setBusy(true);
    const res = await fetch(`/api/client-room/${token}/messages`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug, text: draft }),
    });
    setBusy(false);
    if (!res.ok) return;
    setDraft("");
    await load();
  }

  return (
    <section className="space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium">{ROOM_COPY.messagesClientTitle}</h2>
        <p className="text-xs text-ink-3">{ROOM_COPY.messagesClientHint}</p>
      </div>
      <ul className="space-y-3">
        {messages.map((msg) => {
          const isYou = msg.author === "client";
          return (
            <li
              key={msg.id}
              className={cn(
                "rounded-[9px] border border-line p-3 text-sm",
                isYou && "bg-[#FAFAFA]",
              )}
            >
              <div className="flex justify-between gap-2 text-xs">
                <span className="font-medium">
                  {isYou ? ROOM_COPY.you : ownerName}
                </span>
                <span className="tabular text-ink-3">
                  {formatLastEdited(new Date(msg.created_at))}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap leading-6">{msg.body}</p>
            </li>
          );
        })}
      </ul>
      {!readOnly ? (
        <div className="space-y-2">
          <textarea
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={ROOM_COPY.clientComposerPlaceholder}
            className="w-full rounded-control border border-line px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          />
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="min-h-11"
            loading={busy}
            onClick={() => void send()}
          >
            {ROOM_COPY.send}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
