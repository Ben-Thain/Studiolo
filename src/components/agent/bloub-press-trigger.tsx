"use client";

import { useState } from "react";
import { useLongPress } from "@/hooks/use-long-press";
import { BLOUB_COPY } from "@/lib/agent/copy";
import { mobileHaptic } from "@/lib/motion/haptics";
import { cn } from "@/lib/utils";
import { useAgent } from "./agent-provider";
import { BloubAvatar } from "./bloub-avatar";

export function BloubPressTrigger({
  size,
  className,
  onTap,
}: {
  size: number;
  className?: string;
  onTap?: () => void;
}) {
  const { prefs, bloubState, bloubExpression, sheetPop, setCustomiserOpen } =
    useAgent();
  const [holding, setHolding] = useState(false);
  const longPress = useLongPress(
    () => {
      mobileHaptic(12);
      setCustomiserOpen(true);
    },
    {
      onPressStart: () => setHolding(true),
      onPressEnd: () => setHolding(false),
    },
  );
  return (
    <button
      type="button"
      aria-label={BLOUB_COPY.landmark}
      {...longPress}
      onClick={(event) => {
        longPress.onClickCapture(event);
        if (!event.defaultPrevented) onTap?.();
      }}
      className={cn(
        "pressable inline-flex touch-manipulation select-none [-webkit-touch-callout:none]",
        holding && "scale-[0.94]",
        className,
      )}
      style={{ transition: "transform 160ms ease" }}
    >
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