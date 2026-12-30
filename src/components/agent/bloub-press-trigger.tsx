"use client";

import { useState } from "react";
import { useLongPress } from "@/hooks/use-long-press";
import { BLOUB_COPY } from "@/lib/agent/copy";
import { MOTION_MS } from "@/lib/motion/ios";
import { cn } from "@/lib/utils";
import { useAgent } from "./agent-provider";
import { BloubAvatar } from "./bloub-avatar";

const MIN_TAP_PX = 44;

export function BloubPressTrigger({
  size,
  buttonSize = 32,
  className,
  onTap,
}: {
  /** Visible Bloub character size (see BloubAvatar). */
  size: number;
  /** Touch target box; expanded to 44×44 when smaller. */
  buttonSize?: number;
  className?: string;
  onTap?: () => void;
}) {
  const { prefs, bloubState, bloubExpression, sheetPop, setCustomiserOpen } =
    useAgent();
  const [holding, setHolding] = useState(false);
  const [pressed, setPressed] = useState(false);
  const hitPad = Math.max(0, (MIN_TAP_PX - buttonSize) / 2);
  const longPress = useLongPress(
    () => {
      setCustomiserOpen(true);
    },
    {
      onPressStart: () => setHolding(true),
      onPressEnd: () => setHolding(false),
    },
  );
  const scale = holding ? 0.94 : pressed ? 0.97 : 1;

  return (
    <button
      type="button"
      aria-label={BLOUB_COPY.landmark}
      {...longPress}
      onPointerDown={(event) => {
        setPressed(true);
        longPress.onPointerDown(event);
      }}
      onPointerUp={() => {
        setPressed(false);
        longPress.onPointerUp();
      }}
      onPointerLeave={() => {
        setPressed(false);
        longPress.onPointerLeave();
      }}
      onPointerCancel={() => {
        setPressed(false);
        longPress.onPointerCancel();
      }}
      onClick={(event) => {
        longPress.onClickCapture(event);
        if (!event.defaultPrevented) onTap?.();
      }}
      className={cn(
        "relative inline-flex touch-manipulation select-none items-center justify-center p-0 [-webkit-touch-callout:none]",
        className,
      )}
      style={{
        width: buttonSize,
        height: buttonSize,
        transform: `scale(${scale})`,
        transition: `transform ${pressed || holding ? MOTION_MS.pressDown : MOTION_MS.pressRelease}s cubic-bezier(0.22, 1, 0.36, 1)`,
      }}
    >
      {hitPad > 0 ? (
        <span
          aria-hidden
          className="absolute inset-0"
          style={{
            top: -hitPad,
            right: -hitPad,
            bottom: -hitPad,
            left: -hitPad,
          }}
        />
      ) : null}
      <BloubAvatar
        size={size}
        color={prefs.color}
        shape={prefs.shape}
        state={bloubState}
        expression={bloubExpression}
        pop={sheetPop}
      />
    </button>
  );
}