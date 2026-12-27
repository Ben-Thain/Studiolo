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
import {
  siteClientFormPath,
  siteClientRoomPath,
} from "@/lib/sites/client-routes";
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
  const enquiriesBlock = (
    <div className="mb-10 min-[900px]:mb-10">
      <MobileSectionLabel title={SUBMISSIONS_COPY.enquiriesTitle} className="mb-3" />
      <div className="mb-4 hidden min-[900px]:block">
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
          <p className="mt-6 hidden max-w-[944px] text-xs leading-4 text-ink-3 min-[900px]:block">
            {SUBMISSIONS_COPY.waitingFootnote}
          </p>
        </>
      )}
    </div>
  );

  const roomsBlock = (
    <div className="mb-10 min-[900px]:mb-0">
      <MobileSectionLabel title={ROOM_COPY.sectionTitle} className="mb-3" />
      <SectionHeader
        title={ROOM_COPY.sectionTitle}
        lead={ROOM_COPY.sectionLead}
        className="hidden min-[900px]:block"
      />
      {rooms.length === 0 ? (
        <RoomsEmpty />
      ) : (
        <>
          <RoomsTable siteId={siteId} rooms={rooms} />
          <RoomsMobile siteId={siteId} rooms={rooms} />
          <p className="mt-6 hidden max-w-[944px] text-xs leading-4 text-ink-3 min-[900px]:block">
            {ROOM_COPY.clientsSidebarFootnote}
          </p>
        </>
      )}
    </div>
  );

  return (
    <>
      <div className="min-[900px]:hidden">
        {roomsBlock}
        {enquiriesBlock}
        <MobileClientsFooter siteId={siteId} siteName={siteName} siteLive={siteLive} />
      </div>
      <div className="hidden min-[900px]:block">
        {enquiriesBlock}
        {roomsBlock}
      </div>
    </>
  );
}

function MobileSectionLabel({
  title,
  className,
}: {
  title: string;
  className?: string;
}) {
  return (
    <h2
      className={cn(
        "text-[13px] font-medium leading-5 text-ink-3 min-[900px]:hidden",
        className,
      )}
    >
      {title}
    </h2>
  );
}

function SectionHeader({
  title,
  lead,
  className,
}: {
  title: string;
  lead: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-4", className)}>
      <h2 className="text-sm font-medium leading-5 text-ink">{title}</h2>
      <p className="mt-1 text-sm leading-5 text-ink-3">{lead}</p>
    </div>
  );
}

function MobileClientsFooter({
  siteId,
  siteName,
  siteLive,
}: {
  siteId: string;
  siteName: string;
  siteLive: boolean;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const router = useRouter();
  return (
    <>
      <div className="mt-6 flex flex-col gap-2 border-t border-black/[0.06] pt-4">
        <Button
          variant="secondary"
          size="touch"
          className="w-full"
          href={siteClientFormPath(siteId)}
          icon={<Icon name="gear" size={16} aria-hidden />}
        >
          {SUBMISSIONS_COPY.formSettings}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="touch"
          className="w-full"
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
        <tr className="h-10 border-b border-black/[0.06] text-left text-xs leading-4 text-ink-3">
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
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  return (
    <ul className="divide-y divide-black/[0.06] min-[900px]:hidden">
      {rooms.map((room) => {
        const preview = room.last_email_reply_at
          ? `${ROOM_COPY.repliedViaEmail} ${formatLastEdited(new Date(room.last_email_reply_at))}`
          : extrasLine(room, today);
        return (
          <li key={room.id}>
            <Link
              href={siteClientRoomPath(siteId, room.id)}
              className="flex min-h-11 items-start gap-2 py-3"
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-ink">{room.name}</span>
                  {(room.unread_count ?? 0) > 0 ? (
                    <span className="rounded-full bg-[#F4F4F4] px-2 py-0.5 text-[11.5px] font-medium tabular text-ink">
                      {ROOM_COPY.unreadPill(room.unread_count!)}
                    </span>
                  ) : null}
                </span>
                {preview ? (
                  <span className="mt-1 block line-clamp-2 text-[13px] leading-5 text-ink-3">
                    {preview}
                  </span>
                ) : null}
              </span>
              <span className="mt-0.5 inline-flex shrink-0 items-center gap-1.5 text-[13px] text-ink-2">
                <StageChip stage={room.stage} active={room.active} />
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
    <tr className="border-b border-black/[0.06] text-sm leading-5 text-ink">
      <td className="py-3 pr-4 align-top">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={siteClientRoomPath(siteId, room.id)}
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
        <StageChip stage={room.stage} active={room.active} />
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

function StageChip({
  stage,
  active,
}: {
  stage: ClientRoomStage;
  active: boolean;
}) {
  const label =
    stage === "pitch"
      ? ROOM_COPY.stagePitch
      : stage === "active"
        ? ROOM_COPY.stageActive
        : ROOM_COPY.stageDone;
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium leading-4",
        active ? "bg-[#111111] text-white" : "bg-[#F3F3F5] text-ink-3",
      )}
    >
      {label}
    </span>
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
          href={siteClientFormPath(siteId)}
          variant="secondary"
          className="gap-1.5 text-[13.5px]"
        >
          <Icon name="gear" size={14} aria-hidden />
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
