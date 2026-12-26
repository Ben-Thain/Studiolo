"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { setClientLinkActive } from "@/app/(app)/sites/[siteId]/actions/client-links";
import { SubmissionsList } from "@/components/sites/submissions-list";
import { ClientLinkFormDialog } from "@/components/sites/client-link-form-dialog";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { Menu } from "@/components/ui/menu";
import { RowAction, RowActionLink } from "@/components/ui/row-action";
import { useToast } from "@/components/ui/toast";
import { extrasLine, openedLine } from "@/lib/client-links/copy-lines";
import { formatLastEdited } from "@/lib/dates";
import { roomStatusPill } from "@/lib/client-rooms/list-status";
import { CLIENT_COPY } from "@/lib/sites/copy";
import type { ClientRoomStage } from "@/lib/client-rooms/types";
import { ROOM_COPY, SUBMISSIONS_COPY } from "@/lib/sites/copy";
import { cn } from "@/lib/utils";

type SubmissionRow = {
  id: string;
  name: string;
  email: string;
  message: string;
  created_at: string;
  read_at: string | null;
  replied_at: string | null;
  client_link_id: string | null;
  client_link_label: string | null;
  answers: unknown;
};

type RoomRow = {
  id: string;
  name: string;
  token: string;
  url: string;
  stage: ClientRoomStage;
  project_label: string | null;
  client_email: string | null;
  active: boolean;
  submission_id: string | null;
  created_at: string;
  opens_count: number;
  last_opened_at: string | null;
  note: string | null;
  pinned_label: string | null;
  pinned_element_id: string | null;
  show_prices: boolean;
  hold_text: string | null;
  hold_until: string | null;
  unread_count?: number;
  last_email_reply_at?: string | null;
};

export function ClientsHub({
  siteId,
  siteName,
  siteLive,
  initialRows,
  linkNames,
  rooms,
}: {
  siteId: string;
  siteName: string;
  siteLive: boolean;
  initialRows: SubmissionRow[];
  linkNames: Record<string, string>;
  rooms: RoomRow[];
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <>
      <div className="mb-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-sm font-medium leading-5 text-ink">
            {SUBMISSIONS_COPY.enquiriesTitle}
          </h2>
        </div>
        {initialRows.length === 0 ? (
          <EnquiriesEmpty />
        ) : (
          <>
            <SubmissionsList
              siteId={siteId}
              initialRows={initialRows}
              linkNames={linkNames}
            />
            <p className="mt-6 max-w-[944px] text-xs leading-4 text-ink-3">
              {SUBMISSIONS_COPY.waitingFootnote}
            </p>
          </>
        )}
      </div>

      <div>
        <SectionHeader
          title={ROOM_COPY.sectionTitle}
          lead={ROOM_COPY.sectionLead}
        />
        {rooms.length === 0 ? (
          <RoomsEmpty />
        ) : (
          <>
            <RoomsTable siteId={siteId} rooms={rooms} />
            <RoomsMobile siteId={siteId} rooms={rooms} />
            <p className="mt-6 max-w-[944px] text-xs leading-4 text-ink-3">
              {ROOM_COPY.clientsSidebarFootnote}
            </p>
          </>
        )}
      </div>

      <ClientLinkFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        siteId={siteId}
        siteName={siteName}
        mode="create"
        dialogVariant="room"
        onSaved={() => {
          setCreateOpen(false);
          router.refresh();
        }}
      />
    </>
  );
}

function SectionHeader({ title, lead }: { title: string; lead: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-sm font-medium leading-5 text-ink">{title}</h2>
      <p className="mt-1 text-sm leading-5 text-ink-3">{lead}</p>
    </div>
  );
}

function EnquiriesEmpty() {
  return (
    <div className="flex max-w-[944px] flex-col items-start gap-3 py-6">
      <Icon name="inbox" size={24} className="text-ink-3" aria-hidden />
      <h3 className="text-sm font-medium leading-5 text-ink">
        {SUBMISSIONS_COPY.emptyTitle}
      </h3>
      <p className="text-sm leading-5 text-ink-3">
        {SUBMISSIONS_COPY.emptyLead}
      </p>
    </div>
  );
}

function RoomsEmpty() {
  return (
    <div className="flex max-w-[944px] flex-col items-start gap-3 py-6">
      <h3 className="text-sm font-medium leading-5 text-ink">
        {ROOM_COPY.emptyRoomsTitle}
      </h3>
      <p className="text-sm leading-5 text-ink-3">{ROOM_COPY.emptyRoomsLead}</p>
    </div>
  );
}

function RoomsTable({ siteId, rooms }: { siteId: string; rooms: RoomRow[] }) {
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const router = useRouter();
  const { toast } = useToast();
  return (
    <table className="hidden w-full max-w-[944px] border-collapse min-[900px]:table">
      <thead>
        <tr className="h-10 border-b border-line text-left text-xs leading-4 text-ink-3">
          <th className="font-normal">{ROOM_COPY.columnClient}</th>
          <th className="w-[232px] font-normal">{CLIENT_COPY.columnOpened}</th>
          <th className="font-normal">{ROOM_COPY.columnStage}</th>
          <th className="w-[128px] text-right font-normal" />
        </tr>
      </thead>
      <tbody>
        {rooms.map((room) => (
          <RoomRow
            key={room.id}
            siteId={siteId}
            room={room}
            today={today}
            onRefresh={() => router.refresh()}
            toast={toast}
          />
        ))}
      </tbody>
    </table>
  );
}

function RoomsMobile({ siteId, rooms }: { siteId: string; rooms: RoomRow[] }) {
  return (
    <ul className="divide-y divide-line min-[900px]:hidden">
      {rooms.map((room) => {
        const pill = roomStatusPill(room.stage, room.active);
        return (
          <li key={room.id}>
            <Link
              href={`/sites/${siteId}/rooms/${room.id}`}
              className="flex min-h-[52px] items-center justify-between gap-3 py-3 text-sm"
            >
              <span>
                <span className="font-medium text-ink">{room.name}</span>
                {room.project_label ? (
                  <span className="mt-0.5 block text-xs text-ink-3">
                    {room.project_label}
                  </span>
                ) : null}
              </span>
              <span className="inline-flex items-center gap-2 text-[13px] text-ink-2">
                <span className={cn("size-2 rounded-full", pill.dotClass)} />
                {pill.label}
                <Icon name="chevron-right" size={16} className="text-ink-3" />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function RoomRow({
  siteId,
  room,
  today,
  onRefresh,
  toast,
}: {
  siteId: string;
  room: RoomRow;
  today: string;
  onRefresh: () => void;
  toast: ReturnType<typeof useToast>["toast"];
}) {
  const pill = roomStatusPill(room.stage, room.active);

  async function toggleActive() {
    const result = await setClientLinkActive(siteId, room.id, !room.active);
    if (!result.ok) {
      toast({ message: CLIENT_COPY.saveFailed, region: "site" });
      return;
    }
    toast({
      message: room.active ? CLIENT_COPY.turnedOffToast : CLIENT_COPY.turnedOn,
      region: "site",
    });
    onRefresh();
  }

  return (
    <tr className="border-b border-line text-sm leading-5 text-ink">
      <td className="py-3 pr-4 align-top">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/sites/${siteId}/rooms/${room.id}`}
            className={cn(
              "font-medium hover:text-ink-hover",
              !room.active && "text-ink-3",
            )}
          >
            {room.name}
          </Link>
          {(room.unread_count ?? 0) > 0 ? (
            <span className="rounded-full bg-[#F4F4F4] px-2 py-0.5 text-[11.5px] font-medium tabular text-ink">
              {ROOM_COPY.unreadPill(room.unread_count!)}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-xs leading-4 text-ink-3">
          {room.last_email_reply_at
            ? `${ROOM_COPY.repliedViaEmail} ${formatLastEdited(new Date(room.last_email_reply_at))}`
            : extrasLine(room, today)}
        </p>
      </td>
      <td
        className={cn(
          "py-3 tabular-nums",
          room.active ? "text-ink-2" : "text-ink-3",
        )}
      >
        {openedLine(room.opens_count, room.last_opened_at)}
      </td>
      <td className="py-3">
        <span className="inline-flex items-center gap-2 text-[13px] text-ink-2">
          <span
            className={cn("size-2 rounded-full", pill.dotClass)}
            aria-hidden
          />
          {pill.label}
        </span>
      </td>
      <td className="py-3 text-right align-top">
        <Menu
          trigger={
            <RowAction
              type="button"
              aria-label={`More actions for ${room.name}`}
              className="px-2"
            >
              <Icon name="ellipsis" size={16} />
            </RowAction>
          }
          items={[
            {
              id: "toggle",
              label: room.active ? CLIENT_COPY.turnOff : CLIENT_COPY.turnOn,
              onSelect: () => void toggleActive(),
            },
          ]}
        />
      </td>
    </tr>
  );
}

export function ClientsHubHeaderActions({
  siteId,
  siteName,
  siteLive,
}: {
  siteId: string;
  siteName: string;
  siteLive: boolean;
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-3">
        <RowActionLink
          href={`/sites/${siteId}/settings/contact-form`}
          variant="secondary"
          className="text-[13.5px]"
        >
          {SUBMISSIONS_COPY.formSettings}
        </RowActionLink>
        <Button
          type="button"
          size="form"
          disabled={!siteLive}
          onClick={() => setCreateOpen(true)}
        >
          + {ROOM_COPY.newRoom}
        </Button>
      </div>
      <ClientLinkFormDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        siteId={siteId}
        siteName={siteName}
        mode="create"
        dialogVariant="room"
        onSaved={() => {
          setCreateOpen(false);
          router.refresh();
        }}
      />
    </>
  );
}
