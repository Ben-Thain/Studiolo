"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { createSpringBox, type SpringBox } from "./spring";

export type AskHandTarget = {
  left: number;
  top: number;
  width: number;
  height: number;
} | null;

type AskHandProps = {
  targetRect: AskHandTarget;
  reducedMotion: boolean;
  className?: string;
};

function toBox(rect: NonNullable<AskHandTarget>): SpringBox {
  return {
    x: rect.left,
    y: rect.top,
    w: rect.width,
    h: rect.height,
  };
}

/**
 * Hairline frame overlay for the element Ask is highlighting (decorative only).
 */
export function AskHand({ targetRect, reducedMotion, className }: AskHandProps) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const springRef = useRef(createSpringBox({ x: 0, y: 0, w: 0, h: 0 }));
  const [box, setBox] = useState<SpringBox | null>(null);

  useEffect(() => {
    const spring = springRef.current;
    if (!targetRect) {
      spring.cancel();
      return;
    }
    const next = toBox(targetRect);
    if (reducedMotion) {
      spring.cancel();
      return;
    }
    spring.setTarget(next);
    spring.tick(setBox);
    return () => spring.cancel();
  }, [targetRect, reducedMotion]);

  if (!mounted || !targetRect) return null;
  const frame = reducedMotion ? toBox(targetRect) : box ?? toBox(targetRect);
  if (frame.w <= 0 || frame.h <= 0) return null;

  return createPortal(
    <div
      aria-hidden
      className={cn("pointer-events-none fixed z-[60]", className)}
      style={{
        left: frame.x,
        top: frame.y,
        width: frame.w,
        height: frame.h,
      }}
    >
      <div className="absolute inset-0 rounded-[2px] border border-[#EAEAEA]" />
    </div>,
    document.body,
  );
}