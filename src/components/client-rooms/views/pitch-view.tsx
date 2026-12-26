"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ROOM_COPY } from "@/lib/sites/copy";
import type { ClientRoomLinkRow } from "@/lib/client-rooms/types";

export function PitchView({
  link,
  token,
  slug,
}: {
  link: ClientRoomLinkRow;
  token: string;
  slug: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/client-room/${token}/accept`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ slug }),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Could not accept. Try again.");
      return;
    }
    window.location.reload();
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-medium uppercase tracking-wide text-ink-3">
          {ROOM_COPY.stagePitch}
        </p>
        <h1 className="mt-1 text-2xl font-medium leading-8">
          {link.project_label ?? link.name}
        </h1>
      </header>
      {link.proposal_summary ? (
        <div className="space-y-2">
          <h2 className="text-sm font-medium">{ROOM_COPY.proposalSummary}</h2>
          <p className="whitespace-pre-wrap text-sm leading-6 text-ink-2">
            {link.proposal_summary}
          </p>
        </div>
      ) : null}
      {link.price_text ? (
        <p className="text-lg font-medium tabular-nums">{link.price_text}</p>
      ) : null}
      <div className="flex flex-col gap-2 text-sm">
        {link.stripe_url ? (
          <a href={link.stripe_url} className="underline" target="_blank" rel="noreferrer">
            {ROOM_COPY.paymentLink}
          </a>
        ) : null}
        {link.booking_url ? (
          <a href={link.booking_url} className="underline" target="_blank" rel="noreferrer">
            {ROOM_COPY.booking}
          </a>
        ) : null}
        {link.phone ? (
          <a href={link.phone}>{ROOM_COPY.phone}</a>
        ) : null}
        {link.whatsapp ? (
          <a href={link.whatsapp} target="_blank" rel="noreferrer">
            {ROOM_COPY.whatsapp}
          </a>
        ) : null}
      </div>
      {link.accepted_at ? (
        <div className="space-y-2">
          <p className="text-sm font-medium">{ROOM_COPY.proposalAccepted}</p>
          <p className="text-sm text-ink-3">{ROOM_COPY.proposalAcceptedThanks}</p>
        </div>
      ) : (
        <Button type="button" loading={busy} onClick={() => void accept()}>
          {ROOM_COPY.accept}
        </Button>
      )}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}