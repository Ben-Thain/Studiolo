import type { ClientRoomStage } from "./types";

export type RoomStatusPill = {
  label: string;
  dotClass: string;
};

export function roomStatusPill(
  stage: ClientRoomStage,
  active: boolean,
): RoomStatusPill {
  if (!active) {
    return { label: "Off", dotClass: "bg-ink-3" };
  }
  switch (stage) {
    case "pitch":
      return { label: "Pitch", dotClass: "bg-amber-500" };
    case "active":
      return { label: "Active", dotClass: "bg-emerald-500" };
    case "done":
      return { label: "Done", dotClass: "bg-ink-2" };
    default:
      return { label: stage, dotClass: "bg-ink-3" };
  }
}