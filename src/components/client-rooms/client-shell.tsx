import type { ReactNode } from "react";
import { ClientLinkNoteBand } from "@/components/client-links/client-link-note-band";
import { ROOM_COPY } from "@/lib/sites/copy";
import type { ClientRoomLinkRow } from "@/lib/client-rooms/types";

export function ClientRoomShell({
  link,
  children,
}: {
  link: Pick<
    ClientRoomLinkRow,
    "name" | "note" | "hold_text" | "hold_until" | "stage"
  >;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-bg text-ink">
      <ClientLinkNoteBand
        name={link.name}
        note={link.note}
        holdText={link.hold_text}
        holdUntil={link.hold_until}
      />
      <main className="mx-auto max-w-[640px] px-4 py-8 sm:px-6">{children}</main>
      <footer className="pb-8 text-center text-xs text-ink-3">
        {link.stage === "active" ? ROOM_COPY.messagesPlaceholder : null}
      </footer>
    </div>
  );
}