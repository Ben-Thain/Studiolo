"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { setRoomStage } from "@/app/(app)/sites/[siteId]/actions/client-rooms";
import { usePhoneViewport } from "@/hooks/use-phone-viewport";
import { shareOrCopyUrl } from "@/lib/share";
import {
  useSuppressSiteTabBar,
} from "@/components/sites/site-shell-chrome-context";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { useToast } from "@/components/ui/toast";
import { ClientLinkFormDialog } from "@/components/sites/client-link-form-dialog";
import { ProRoomWorkspace } from "@/components/sites/pro-room-workspace";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { Segmented } from "@/components/ui/segmented";
import { extrasLine } from "@/lib/client-links/copy-lines";
import { roomStatusPill } from "@/lib/client-rooms/list-status";
import type { ClientRoomWorkspace } from "@/lib/client-rooms/types";
import type { ClientRoomStage } from "@/lib/client-rooms/types";
import { formatLastEdited } from "@/lib/dates";
import { siteClientRoomPath } from "@/lib/sites/client-routes";
import { ROOM_COPY } from "@/lib/sites/copy";
import { cn } from "@/lib/utils";

const HAIRLINE = "border-black/[0.06]";

export type ProClientsRoomRow = {
  id: string;
  name: string;
  stage: ClientRoomStage;
  active: boolean;
  unread_count?: number;
  last_email_reply_at?: string | null;
  opens_count: number;
  last_opened_at: string | null;
  note: string | null;
  pinned_label: string | null;
  pinned_element_id: string | null;
  show_prices: boolean;
  hold_text: string | null;
  hold_until: string | null;
};

type MobilePanel = "details" | "messages";

export function ProClientsShell({
  siteId,
  siteName,
  siteLive,
  linkId,
  rooms,
  workspace,
  emailConfigured,
}: {
  siteId: string;
  siteName: string;
  siteLive: boolean;
  linkId: string;
  rooms: ProClientsRoomRow[];
  workspace: ClientRoomWorkspace;
  emailConfigured: boolean;
}) {
  const router = useRouter();
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [createOpen, setCreateOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>("details");
  const [stageSheetOpen, setStageSheetOpen] = useState(false);
  const [stageBusy, setStageBusy] = useState(false);
  const phone = usePhoneViewport();
  const { toast } = useToast();
  useSuppressSiteTabBar(
    "client-room-composer",
    phone && mobilePanel === "messages",
  );

  async function changeStage(stage: ClientRoomStage) {
    setStageBusy(true);
    const result = await setRoomStage(siteId, workspace.link.id, stage);
    setStageBusy(false);
    if (!result.ok) {
      toast({ message: ROOM_COPY.failed, region: "site" });
      return;
    }
    setStageSheetOpen(false);
    router.refresh();
  }

  return (
    <>
      <div className="flex min-h-[calc(100dvh-52px)] min-h-0 flex-1 flex-col bg-white min-[900px]:flex-row">
        <aside
          className={cn(
            "hidden w-[260px] shrink-0 flex-col border-r bg-white min-[900px]:flex",
            HAIRLINE,
          )}
        >
          <div className={cn("flex items-center justify-between gap-2 px-4 py-3", HAIRLINE, "border-b")}>
            <h2 className="text-[13px] font-medium leading-5 text-ink">
              {ROOM_COPY.sectionTitle}
            </h2>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 rounded-full px-2.5 text-[13px] font-medium text-ink-2 hover:bg-[#F3F3F5] hover:text-ink"
              disabled={!siteLive}
              onClick={() => setCreateOpen(true)}
            >
              + {ROOM_COPY.newRoom}
            </Button>
          </div>
          <nav
            aria-label="Client rooms"
            className="min-h-0 flex-1 overflow-y-auto px-2 py-2"
          >
            <ul className="space-y-px">
              {rooms.map((room) => (
                <RoomListItem
                  key={room.id}
                  siteId={siteId}
                  room={room}
                  selected={room.id === linkId}
                  today={today}
                />
              ))}
            </ul>
          </nav>
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div
            className={cn(
              "flex shrink-0 items-center gap-2 border-b bg-white px-4 py-2 min-[900px]:hidden",
              HAIRLINE,
            )}
          >
            <button
              type="button"
              className="inline-flex min-h-10 min-w-0 flex-1 items-center gap-1.5 rounded-[10px] bg-[#F3F3F5] px-3 text-left text-[15px] font-medium text-ink"
              onClick={() => setPickerOpen(true)}
            >
              <span className="truncate">{workspace.link.name}</span>
              <Icon name="chevron-down" size={16} className="shrink-0 text-ink-3" />
            </button>
            <button
              type="button"
              className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-[10px] bg-[#F3F3F5] px-3 text-[13px] font-medium text-ink"
              onClick={() => setStageSheetOpen(true)}
            >
              {workspace.link.stage === "pitch"
                ? ROOM_COPY.stagePitch
                : workspace.link.stage === "active"
                  ? ROOM_COPY.stageActive
                  : ROOM_COPY.stageDone}
              <span className="text-ink-3">▾</span>
            </button>
            <button
              type="button"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-[10px] text-ink-2"
              aria-label="Share client room link"
              onClick={() => {
                void shareOrCopyUrl({
                  title: workspace.link.name,
                  url: workspace.url,
                }).then((result) => {
                  if (result === "copied") {
                    toast({ message: "Link copied", region: "site" });
                  }
                });
              }}
            >
              <Icon name="external" size={18} />
            </button>
          </div>

          <div
            className={cn(
              "shrink-0 border-b bg-white px-4 py-2 min-[900px]:hidden",
              HAIRLINE,
            )}
          >
            <Segmented
              label="Workspace panel"
              value={mobilePanel}
              quiet
              compact
              options={[
                { value: "details", label: "Details" },
                { value: "messages", label: "Messages" },
              ]}
              onChange={(v) => setMobilePanel(v as MobilePanel)}
            />
          </div>

          <div className="flex min-h-0 min-w-0 flex-1 min-[900px]:flex-row">
            <div
              className={cn(
                "min-h-0 w-full shrink-0 overflow-y-auto border-r bg-white min-[900px]:block min-[900px]:w-[360px]",
                HAIRLINE,
                mobilePanel === "details" ? "block" : "hidden",
              )}
            >
              <div className="px-4 py-5 min-[900px]:px-5 min-[900px]:py-6">
                <ProRoomWorkspace
                  siteId={siteId}
                  workspace={workspace}
                  emailConfigured={emailConfigured}
                  layout="shell-details"
                />
              </div>
            </div>
            <div
              className={cn(
                "min-h-0 min-w-0 flex-1 bg-white",
                mobilePanel === "messages"
                  ? "flex flex-col overflow-hidden"
                  : "hidden min-[900px]:block min-[900px]:overflow-y-auto",
              )}
            >
              <div
                className={cn(
                  "px-4 py-5 min-[900px]:px-6 min-[900px]:py-6",
                  mobilePanel === "messages" && "flex min-h-0 flex-1 flex-col p-0",
                )}
              >
                <ProRoomWorkspace
                  siteId={siteId}
                  workspace={workspace}
                  emailConfigured={emailConfigured}
                  layout="shell-messages"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <MobileBottomSheet
        open={stageSheetOpen}
        onClose={() => setStageSheetOpen(false)}
        title="Stage"
      >
        <ul className="divide-y divide-black/[0.06]">
          {(["pitch", "active", "done"] as const).map((stage) => {
            const label =
              stage === "pitch"
                ? `${ROOM_COPY.stagePitch} ▾`
                : stage === "active"
                  ? `${ROOM_COPY.stageActive} ▾`
                  : `${ROOM_COPY.stageDone} ▾`;
            const selected = workspace.link.stage === stage;
            return (
              <li key={stage}>
                <button
                  type="button"
                  disabled={stageBusy}
                  className={cn(
                    "flex min-h-12 w-full items-center justify-between px-2 text-base text-ink",
                    selected && "font-medium",
                  )}
                  onClick={() => void changeStage(stage)}
                >
                  {label.replace(" ▾", "")}
                  {selected ? <Icon name="check" size={18} /> : null}
                </button>
              </li>
            );
          })}
        </ul>
      </MobileBottomSheet>

      <MobileBottomSheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={ROOM_COPY.sectionTitle}
      >
        <ul className="mt-2 divide-y divide-black/[0.06]">
          {rooms.map((room) => (
            <li key={room.id}>
              <Link
                href={siteClientRoomPath(siteId, room.id)}
                className="flex min-h-11 items-center gap-2 px-2 py-3"
                onClick={() => setPickerOpen(false)}
              >
                <span className="min-w-0 flex-1 truncate font-medium text-ink">
                  {room.name}
                </span>
                <StagePill stage={room.stage} active={room.active} />
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-black/[0.06] pt-4">
          <Button
            type="button"
            variant="secondary"
            size="touch"
            className="w-full"
            disabled={!siteLive}
            onClick={() => {
              setPickerOpen(false);
              setCreateOpen(true);
            }}
          >
            + {ROOM_COPY.newRoom}
          </Button>
        </div>
      </MobileBottomSheet>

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

function RoomListItem({
  siteId,
  room,
  selected,
  today,
}: {
  siteId: string;
  room: ProClientsRoomRow;
  selected: boolean;
  today: string;
}) {
  const href = siteClientRoomPath(siteId, room.id);
  const preview = room.last_email_reply_at
    ? `${ROOM_COPY.repliedViaEmail} ${formatLastEdited(new Date(room.last_email_reply_at))}`
    : extrasLine(room, today);
  const unread = (room.unread_count ?? 0) > 0;

  return (
    <li>
      <Link
        href={href}
        aria-current={selected ? "page" : undefined}
        className={cn(
          "block rounded-[10px] px-2 py-2.5 transition-colors",
          selected ? "bg-[#F3F3F5]" : "hover:bg-fill-hover",
          !room.active && !selected && "opacity-70",
        )}
      >
        <div className="flex items-start gap-2">
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  "truncate text-[13px] font-medium leading-5",
                  room.active ? "text-ink" : "text-ink-3",
                )}
              >
                {room.name}
              </span>
              {unread ? (
                <span className="rounded-full bg-[#111111] px-1.5 py-px text-[10px] font-medium tabular text-white">
                  {room.unread_count}
                </span>
              ) : null}
            </span>
            {preview ? (
              <span className="mt-0.5 line-clamp-1 text-xs leading-4 text-ink-3">
                {preview}
              </span>
            ) : null}
          </span>
          <StagePill stage={room.stage} active={room.active} />
        </div>
      </Link>
    </li>
  );
}

function StagePill({
  stage,
  active,
}: {
  stage: ClientRoomStage;
  active: boolean;
}) {
  const pill = roomStatusPill(stage, active);
  const label =
    stage === "pitch"
      ? ROOM_COPY.stagePitch
      : stage === "active"
        ? ROOM_COPY.stageActive
        : ROOM_COPY.stageDone;

  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium leading-4",
        active
          ? "bg-[#111111] text-white"
          : "bg-[#F3F3F5] text-ink-3",
      )}
      title={pill.label}
    >
      {label}
    </span>
  );
}