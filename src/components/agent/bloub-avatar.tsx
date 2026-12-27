"use client";

import {
  BloubBot,
  type ExpressionId,
  type ShapeId,
  type StateId,
} from "@meowsora/bloub";
import { motion, useReducedMotion } from "motion/react";
import { BLOUB_DEFAULT_COLOR } from "@/lib/agent/copy";
import { cn } from "@/lib/utils";

export function BloubAvatar({
  size = 32,
  color = BLOUB_DEFAULT_COLOR,
  shape = "circle",
  state = "idle",
  expression = "neutral",
  follow = false,
  label = "Bloub",
  pop = false,
  className,
}: {
  size?: number;
  color?: string;
  shape?: ShapeId;
  state?: StateId;
  expression?: ExpressionId;
  follow?: boolean;
  label?: string;
  /** Brief spring pop when opening the sheet or tapping the trigger. */
  pop?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const face =
    state === "wink" && expression === "neutral" ? "happy" : expression;

  const bot = (
    <BloubBot
      size={size}
      color={color}
      shape={shape}
      state={state}
      follow={follow}
      paper="#FFFFFF"
      ariaLabel={label}
      expression={face}
    />
  );

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-visible leading-none",
        className,
      )}
      style={{ width: size, height: size, minWidth: size, minHeight: size }}
    >
      {pop && !reduce ? (
        <motion.span
          initial={{ scale: 0.88 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 520, damping: 22 }}
          className="inline-flex"
        >
          {bot}
        </motion.span>
      ) : (
        bot
      )}
    </span>
  );
}