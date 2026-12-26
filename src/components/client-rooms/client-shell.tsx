import type { ReactNode } from "react";
import { ClientLinkNoteBand } from "@/components/client-links/client-link-note-band";
import { StudioloCredit } from "@/components/ui/credit";
import { studioloCreditHref } from "@/lib/addresses";
import type { ClientRoomLinkRow } from "@/lib/client-rooms/types";

export function ClientRoomShell({
  link,
  slug,
  children,
}: {
  slug: string;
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
      <footer className="pb-8">
        <StudioloCredit href={studioloCreditHref(slug)} />
      </footer>
    </div>
  );
}