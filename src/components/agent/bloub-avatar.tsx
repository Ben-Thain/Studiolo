"use client";

import { BloubBot, type ShapeId, type StateId } from "@meowsora/bloub";
import { BLOUB_DEFAULT_COLOR } from "@/lib/agent/copy";

export function BloubAvatar({
  size = 32,
  color = BLOUB_DEFAULT_COLOR,
  shape = "circle",
  state = "idle",
  follow = false,
  label = "Bloub",
}: {
  size?: number;
  color?: string;
  shape?: ShapeId;
  state?: StateId;
  follow?: boolean;
  label?: string;
}) {
  return (
    <BloubBot
      size={size}
      color={color}
      shape={shape}
      state={state}
      follow={follow}
      paper="#FFFFFF"
      ariaLabel={label}
      expression={state === "wink" ? "happy" : "neutral"}
    />
  );
}
