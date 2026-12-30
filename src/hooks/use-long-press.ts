"use client";

import { useCallback, useEffect, useRef } from "react";
import { mobileHaptic } from "@/lib/motion/haptics";

export function useLongPress(
  onLongPress: () => void,
  {
    delayMs = 400,
    onPressStart,
    onPressEnd,
  }: {
    delayMs?: number;
    onPressStart?: () => void;
    onPressEnd?: () => void;
  } = {},
) {
  const timer = useRef<number | null>(null);
  const fired = useRef(false);

  const clear = useCallback(() => {
    if (timer.current) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  useEffect(() => clear, [clear]);

  return {
    onPointerDown: (event: React.PointerEvent) => {
      if (event.button !== 0) return;
      fired.current = false;
      onPressStart?.();
      clear();
      timer.current = window.setTimeout(() => {
        fired.current = true;
        mobileHaptic(12);
        onLongPress();
      }, delayMs);
    },
    onPointerUp: () => {
      clear();
      onPressEnd?.();
    },
    onPointerLeave: () => {
      clear();
      onPressEnd?.();
    },
    onPointerCancel: () => {
      clear();
      onPressEnd?.();
    },
    onClickCapture: (event: React.MouseEvent) => {
      if (fired.current) {
        event.preventDefault();
        event.stopPropagation();
        fired.current = false;
      }
    },
  };
}