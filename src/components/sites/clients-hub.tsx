"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SubmissionsList } from "@/components/sites/submissions-list";
import { ClientLinkFormDialog } from "@/components/sites/client-link-form-dialog";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { RowActionLink } from "@/components/ui/row-action";
import { roomStatusPill } from "@/lib/client-rooms/list-status";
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
          <EnquiriesEmpty siteId={siteId} />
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
          <RoomsEmpty siteLive={siteLive} onNew={() => setCreateOpen(true)} />
        ) : (
          <>
            <RoomsTable siteId={siteId} rooms={rooms} />
            <RoomsMobile siteId={siteId} rooms={rooms} />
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

function SectionHeader({
  title,
  lead,
}: {
  title: string;
  lead: string;
}) {
  return (
    <div className="mb-4">
      <h2 className="text-sm font-medium leading-5 text-ink">{title}</h2>
      <p className="mt-1 text-sm leading-5 text-ink-3">{lead}</p>
    </div>
  );
}

function EnquiriesEmpty({ siteId }: { siteId: string }) {
  return (
    <div className="flex max-w-[944px] flex-col items-start gap-3 py-6">
      <Icon name="inbox" size={24} className="text-ink-3" aria-hidden />
      <h3 className="text-sm font-medium leading-5 text-ink">
        {SUBMISSIONS_COPY.emptyTitle}
      </h3>
      <p className="text-sm leading-5 text-ink-3">
        {SUBMISSIONS_COPY.emptyLead}
      </p>
      <RowActionLink
        href={`/sites/${siteId}/settings/contact-form`}
        variant="secondary"
        className="text-[13.5px]"
      >
        {SUBMISSIONS_COPY.formSettings}
      </RowActionLink>
    </div>
  );
}

function RoomsEmpty({
  siteLive,
  onNew,
}: {
  siteLive: boolean;
  onNew: () => void;
}) {
  return (
    <div className="flex max-w-[944px] flex-col items-start gap-3 py-6">
      <h3 className="text-sm font-medium leading-5 text-ink">
        {ROOM_COPY.emptyRoomsTitle}
      </h3>
      <p className="text-sm leading-5 text-ink-3">{ROOM_COPY.emptyRoomsLead}</p>
      <Button type="button" disabled={!siteLive} onClick={onNew}>
        + {ROOM_COPY.newRoom}
      </Button>
    </div>
  );
}

function RoomsTable({ siteId, rooms }: { siteId: string; rooms: RoomRow[] }) {
  return (
    <table className="hidden w-full max-w-[944px] border-collapse min-[900px]:table">
      <thead>
        <tr className="h-10 border-b border-line text-left text-xs leading-4 text-ink-3">
          <th className="font-normal">{ROOM_COPY.columnClient}</th>
          <th className="font-normal">{ROOM_COPY.columnProject}</th>
          <th className="font-normal">{ROOM_COPY.columnStage}</th>
          <th className="w-8" />
        </tr>
      </thead>
      <tbody>
        {rooms.map((room) => (
          <RoomRow key={room.id} siteId={siteId} room={room} />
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

function RoomRow({ siteId, room }: { siteId: string; room: RoomRow }) {
  const pill = roomStatusPill(room.stage, room.active);
  return (
    <tr className="h-14 border-b border-line text-sm leading-5 text-ink">
      <td>
        <Link
          href={`/sites/${siteId}/rooms/${room.id}`}
          className="font-medium hover:text-ink-hover"
        >
          {room.name}
        </Link>
        {room.client_email ? (
          <p className="text-xs leading-4 text-ink-3">{room.client_email}</p>
        ) : null}
      </td>
      <td className="text-ink-2">{room.project_label ?? "—"}</td>
      <td>
        <span className="inline-flex items-center gap-2 text-[13px] text-ink-2">
          <span
            className={cn("size-2 rounded-full", pill.dotClass)}
            aria-hidden
          />
          {pill.label}
        </span>
      </td>
      <td className="text-right">
        <Link
          href={`/sites/${siteId}/rooms/${room.id}`}
          className="inline-flex text-ink-3 hover:text-ink"
          aria-label={ROOM_COPY.openRoom}
        >
          <Icon name="chevron-right" size={16} />
        </Link>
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