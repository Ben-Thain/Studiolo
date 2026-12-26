"use client";

import { useState } from "react";
import { ROOM_COPY } from "@/lib/sites/copy";
import type { ClientRoomLinkRow } from "@/lib/client-rooms/types";
import { cn } from "@/lib/utils";

const PRIMARY_PILL =
  "inline-flex h-10 items-center justify-center rounded-full bg-[#111111] px-5 text-[15px] font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] hover:opacity-95";
const SECONDARY_PILL =
  "inline-flex h-10 items-center justify-center rounded-full bg-[#F3F3F5] px-5 text-[15px] font-medium text-[#111111] hover:bg-[#EFEFF1]";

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

  const hasIncluded = Boolean(link.proposal_summary?.trim());
  const hasFee = Boolean(link.price_text?.trim());
  const hasReference = Boolean(link.reference_notes?.trim());

  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <h1 className="text-[28px] font-semibold leading-8 tracking-[-0.02em] text-[#111111]">
          {link.project_label ?? link.name}
        </h1>
      </header>

      {hasIncluded || hasFee ? (
        <section className="overflow-hidden rounded-[14px] border border-black/[0.06] bg-white">
          {hasIncluded ? (
            <div className={cn("px-5 py-5", hasFee && "border-b border-black/[0.06]")}>
              <h2 className="text-[11px] font-medium uppercase tracking-wide text-[#737373]">
                What&apos;s included
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-[15px] leading-6 text-[#525252]">
                {link.proposal_summary}
              </p>
            </div>
          ) : null}
          {hasFee ? (
            <div className="px-5 py-5">
              <h2 className="text-[11px] font-medium uppercase tracking-wide text-[#737373]">
                Fee
              </h2>
              <p className="mt-2 text-xl font-medium tabular-nums text-[#111111]">
                {link.price_text}
              </p>
            </div>
          ) : null}
        </section>
      ) : null}

      {hasReference ? (
        <section className="space-y-2">
          <h2 className="text-[11px] font-medium uppercase tracking-wide text-[#737373]">
            {ROOM_COPY.referenceNotes}
          </h2>
          <p className="whitespace-pre-wrap text-[15px] leading-6 text-[#525252]">
            {link.reference_notes}
          </p>
        </section>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {link.accepted_at ? (
          <div className="space-y-1">
            <p className="text-sm font-medium text-[#111111]">
              {ROOM_COPY.proposalAccepted}
            </p>
            <p className="text-sm text-[#737373]">
              {ROOM_COPY.proposalAcceptedThanks}
            </p>
          </div>
        ) : (
          <button
            type="button"
            className={PRIMARY_PILL}
            disabled={busy}
            onClick={() => void accept()}
          >
            {busy ? "…" : ROOM_COPY.accept}
          </button>
        )}
        {link.booking_url ? (
          <a href={link.booking_url} className={SECONDARY_PILL} target="_blank" rel="noreferrer">
            Book a call
          </a>
        ) : null}
        {link.stripe_url ? (
          <a href={link.stripe_url} className={SECONDARY_PILL} target="_blank" rel="noreferrer">
            Pay deposit
          </a>
        ) : null}
        {link.phone || link.whatsapp ? (
          <a
            href={link.whatsapp ?? link.phone ?? "#"}
            className={SECONDARY_PILL}
            target={link.whatsapp ? "_blank" : undefined}
            rel={link.whatsapp ? "noreferrer" : undefined}
          >
            Call or WhatsApp
          </a>
        ) : null}
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}