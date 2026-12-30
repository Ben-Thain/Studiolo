"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import {
  mobileListStagger,
  mobileTapRowClass,
} from "@/components/ui/mobile-ios-large-title";
import { setClientLinkActive } from "@/app/(app)/sites/[siteId]/actions/client-links";
import { SubmissionsList } from "@/components/sites/submissions-list";
import { ClientLinkFormDialog } from "@/components/sites/client-link-form-dialog";
import { Icon } from "@/components/ui/icons";
import { Menu } from "@/components/ui/menu";
import { RowAction } from "@/components/ui/row-action";
import { useToast } from "@/components/ui/toast";
import { extrasLine, openedLine } from "@/lib/client-links/copy-lines";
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
      <div className="mt-8 flex items-center justify-between">
        <Link
          href={siteClientFormPath(siteId)}
          className="text-[13px] leading-5 text-ink-3"
        >
          {SUBMISSIONS_COPY.formSettings}
        </Link>
        <button
          type="button"
          className="text-[13px] leading-5 text-ink-2 disabled:text-ink-4"
          disabled={!siteLive}
          onClick={() => setCreateOpen(true)}
        >
          + {ROOM_COPY.newRoom}
        </button>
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
    <ul className="hidden min-[900px]:block">
      {rooms.map((room) => (
        <li key={room.id} className="border-b border-[#EBEBEF]">
          <RoomRow
            siteId={siteId}
            room={room}
            today={today}
            onRefresh={() => router.refresh()}
            toast={toast}
          />
        </li>
      ))}
    </ul>
  );
}

function RoomsMobile({ siteId, rooms }: { siteId: string; rooms: RoomRow[] }) {
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const reduce = useReducedMotion();
  return (
    <ul className="min-[900px]:hidden">
      {rooms.map((room, index) => {
        const stage =
          room.stage === "pitch"
            ? ROOM_COPY.stagePitch
            : room.stage === "active"
              ? ROOM_COPY.stageActive
              : ROOM_COPY.stageDone;
        const opened =
          room.opens_count > 0
            ? extrasLine(room, today) || "Opened"
            : "Not opened yet";
        return (
          <motion.li
            key={room.id}
            className="border-b border-[#EBEBEF]"
            {...mobileListStagger(index, reduce, { listKey: "clients-hub" })}
          >
            <Link
              href={siteClientRoomPath(siteId, room.id)}
              className={cn(
                mobileTapRowClass,
                "min-h-14 items-center gap-3 py-3",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[17px] leading-6 font-medium text-ink">
                  {room.name}
                </span>
                <span className="mt-0.5 block text-[13px] leading-5 text-ink-3">
                  {stage} · {opened}
                </span>
              </span>
              {(room.unread_count ?? 0) > 0 ? (
                <span className="rounded-full bg-[#F2F2F5] px-2 py-0.5 text-[12px] tabular text-ink-2">
                  {room.unread_count}
                </span>
              ) : null}
              <Icon name="chevron-right" size={16} className="text-ink-3" />
            </Link>
          </motion.li>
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

  const stage =
    room.stage === "pitch"
      ? ROOM_COPY.stagePitch
      : room.stage === "active"
        ? ROOM_COPY.stageActive
        : ROOM_COPY.stageDone;
  const opened =
    room.opens_count > 0
      ? openedLine(room.opens_count, room.last_opened_at)
      : "Not opened yet";

  return (
    <div className="flex items-center gap-3 py-4 text-sm leading-5 text-ink">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={siteClientRoomPath(siteId, room.id)}
            className={cn(
              "text-[15px] font-medium hover:text-ink-hover",
              !room.active && "text-ink-3",
            )}
          >
            {room.name}
          </Link>
          {(room.unread_count ?? 0) > 0 ? (
            <span className="rounded-full bg-[#F2F2F5] px-2 py-0.5 text-[12px] tabular text-ink-2">
              {ROOM_COPY.unreadPill(room.unread_count!)}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-[13px] leading-5 text-ink-3">
          {stage} · {opened}
        </p>
      </div>
      <Icon name="chevron-right" size={16} className="text-ink-3" />
      <div className="text-right">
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
      </div>
    </div>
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
      <div className="flex items-center justify-end gap-4">
        <Link
          href={siteClientFormPath(siteId)}
          className="text-[13px] leading-5 text-ink-3"
        >
          {SUBMISSIONS_COPY.formSettings}
        </Link>
        <button
          type="button"
          className="text-[13px] leading-5 text-ink disabled:text-ink-4"
          disabled={!siteLive}
          onClick={() => setCreateOpen(true)}
        >
          + {ROOM_COPY.newRoom}
        </button>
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
