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
  breathing?: boolean;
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

const LEG = 10;
const OFFSET = 4;
const STROKE = 1.5;

/**
 * Director's Reticle — decorative precision frame around the element Ask highlights.
 */
export function AskHand({
  targetRect,
  reducedMotion,
  breathing = false,
  className,
}: AskHandProps) {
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
      const frame = window.requestAnimationFrame(() => setBox(next));
      return () => window.cancelAnimationFrame(frame);
    }
    spring.setTarget(next);
    spring.tick(setBox);
    return () => spring.cancel();
  }, [targetRect, reducedMotion]);

  if (!mounted || !targetRect) return null;
  const frame = reducedMotion ? toBox(targetRect) : (box ?? toBox(targetRect));
  if (frame.w <= 0 || frame.h <= 0) return null;

  return createPortal(
    <div
      aria-hidden
      className={cn(
        "pointer-events-none fixed z-[60]",
        breathing && !reducedMotion && "animate-[ask-reticle-breathe_1.4s_ease-in-out_infinite]",
        className,
      )}
      style={{
        left: frame.x - OFFSET,
        top: frame.y - OFFSET,
        width: frame.w + OFFSET * 2,
        height: frame.h + OFFSET * 2,
      }}
    >
      <div
        className="absolute rounded-[1px]"
        style={{
          inset: OFFSET,
          background: "rgba(10,10,10,0.025)",
        }}
      />
      <span
        className="absolute left-0 top-0 bg-transparent"
        style={{
          width: LEG,
          height: LEG,
          borderLeft: `${STROKE}px solid #0A0A0A`,
          borderTop: `${STROKE}px solid #0A0A0A`,
        }}
      />
      <span
        className="absolute right-0 top-0 bg-transparent"
        style={{
          width: LEG,
          height: LEG,
          borderRight: `${STROKE}px solid #0A0A0A`,
          borderTop: `${STROKE}px solid #0A0A0A`,
        }}
      />
      <span
        className="absolute bottom-0 left-0 bg-transparent"
        style={{
          width: LEG,
          height: LEG,
          borderBottom: `${STROKE}px solid #0A0A0A`,
          borderLeft: `${STROKE}px solid #0A0A0A`,
        }}
      />
      <span
        className="absolute bottom-0 right-0 bg-transparent"
        style={{
          width: LEG,
          height: LEG,
          borderRight: `${STROKE}px solid #0A0A0A`,
          borderBottom: `${STROKE}px solid #0A0A0A`,
        }}
      />
    </div>,
    document.body,
  );
}