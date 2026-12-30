"use client";

import {
  BloubBot,
  type ExpressionId,
  type ShapeId,
  type StateId,
} from "@meowsora/bloub";
import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import { useEffect } from "react";
import { BLOUB_DEFAULT_COLOR } from "@/lib/agent/copy";
import { POP_SPRING } from "@/lib/motion/ios";
import { cn } from "@/lib/utils";

const VIEWBOX_RATIO = 316 / 200;

function shapeAdjust(shape: ShapeId, visibleSize: number) {
  if (shape === "ghost") {
    return { scale: 1.08, translateY: 0 };
  }
  if (shape === "cloud") {
    return { scale: 1, translateY: -visibleSize * 0.03 };
  }
  return { scale: 1, translateY: 0 };
}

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
  const controls = useAnimationControls();
  const face =
    state === "wink" && expression === "neutral" ? "happy" : expression;
  const renderSize = Math.round(size * VIEWBOX_RATIO);
  const { scale: shapeScale, translateY } = shapeAdjust(shape, size);
  const idle = state === "idle";

  useEffect(() => {
    if (reduce) return;
    if (pop) {
      void controls.set({ scale: 0.96 });
      void controls.start({ scale: 1, transition: POP_SPRING });
    }
  }, [controls, pop, reduce]);

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-visible leading-none",
        className,
      )}
      style={{ width: size, height: size, minWidth: size, minHeight: size }}
    >
      <motion.span
        animate={controls}
        className="absolute left-1/2 top-1/2 inline-flex max-w-none"
        style={{
          width: renderSize,
          height: renderSize,
          x: "-50%",
          y: "-50%",
          translateY,
          scale: shapeScale,
        }}
      >
        <BloubBot
          size={renderSize}
          color={color}
          shape={shape}
          state={state}
          follow={follow}
          paper="#FFFFFF"
          ariaLabel={label}
          expression={face}
          paused={reduce ?? false}
          fps={idle ? 30 : undefined}
        />
      </motion.span>
    </span>
  );
}