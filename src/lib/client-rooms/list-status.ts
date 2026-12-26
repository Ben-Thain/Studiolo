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
    return { label: "Off", dotClass: "bg-[#C7C7CC]" };
  }
  switch (stage) {
    case "pitch":
      return { label: "Pitch", dotClass: "bg-[#111111]" };
    case "active":
      return { label: "Active", dotClass: "bg-[#111111]" };
    case "done":
      return { label: "Done", dotClass: "bg-[#111111]" };
    default:
      return { label: stage, dotClass: "bg-ink-3" };
  }
}