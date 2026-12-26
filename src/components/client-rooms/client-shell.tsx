import type { ReactNode } from "react";
import { ClientLinkNoteBand } from "@/components/client-links/client-link-note-band";
import { StudioloCredit } from "@/components/ui/credit";
import { studioloCreditHref } from "@/lib/addresses";
import type { ClientRoomLinkRow, ClientRoomStage } from "@/lib/client-rooms/types";
import { ROOM_COPY } from "@/lib/sites/copy";
import { cn } from "@/lib/utils";

const HAIRLINE = "border-black/[0.06]";

export function ClientRoomShell({
  link,
  slug,
  children,
  hasContentBelow = false,
}: {
  slug: string;
  link: Pick<
    ClientRoomLinkRow,
    | "name"
    | "note"
    | "hold_text"
    | "hold_until"
    | "stage"
    | "reference_notes"
  >;
  children: ReactNode;
  /** Pitch + live site stack: no full-page height or mid-page credit. */
  hasContentBelow?: boolean;
}) {
  return (
    <div
      className={cn(
        "bg-white text-ink",
        !hasContentBelow && "min-h-dvh",
      )}
    >
      <ClientLinkNoteBand
        name={link.name}
        note={link.note}
        holdText={link.hold_text}
        holdUntil={link.hold_until}
      />
      <main className="mx-auto w-full max-w-[680px] px-5 py-8 sm:px-6">
        <ClientRoomStepper stage={link.stage} />
        {link.reference_notes?.trim() ? (
          <section className="mt-8 space-y-2 border-b border-black/[0.06] pb-8">
            <h2 className="text-[11px] font-medium uppercase tracking-wide text-[#737373]">
              {ROOM_COPY.referenceNotes}
            </h2>
            <p className="whitespace-pre-wrap text-[15px] leading-6 text-[#525252]">
              {link.reference_notes.trim()}
            </p>
          </section>
        ) : null}
        <div className="mt-8">{children}</div>
      </main>
      {hasContentBelow ? (
        <div className={cn("border-b", HAIRLINE)} aria-hidden />
      ) : (
        <footer className="pb-8 pt-2">
          <StudioloCredit href={studioloCreditHref(slug)} />
        </footer>
      )}
    </div>
  );
}

export function ClientRoomStepper({ stage }: { stage: ClientRoomStage }) {
  const steps: { id: ClientRoomStage; label: string }[] = [
    { id: "pitch", label: ROOM_COPY.stagePitch },
    { id: "active", label: ROOM_COPY.stageActive },
    { id: "done", label: ROOM_COPY.stageDone },
  ];
  const activeIndex = steps.findIndex((s) => s.id === stage);

  return (
    <nav aria-label="Project stage" className="w-full">
      <ol className="flex items-center gap-1">
        {steps.map((step, index) => {
          const done = index < activeIndex;
          const current = index === activeIndex;
          return (
            <li key={step.id} className="flex min-w-0 flex-1 items-center gap-1">
              {index > 0 ? (
                <span
                  className={cn(
                    "h-px min-w-2 flex-1",
                    done || current ? "bg-[#111111]/20" : "bg-black/[0.06]",
                  )}
                  aria-hidden
                />
              ) : null}
              <span
                className={cn(
                  "flex w-full min-w-0 items-center justify-center rounded-full px-2 py-1.5 text-center text-[11px] font-medium leading-4 sm:text-xs",
                  current
                    ? "bg-[#111111] text-white shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.14)]"
                    : done
                      ? "bg-[#F3F3F5] text-ink"
                      : "bg-[#F3F3F5] text-ink-3",
                )}
                aria-current={current ? "step" : undefined}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}