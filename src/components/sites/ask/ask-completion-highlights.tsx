"use client";

import { useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

type HighlightTarget = {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
};

type AskCompletionHighlightsProps = {
  elementIds: string[];
  reducedMotion: boolean;
};

export function AskCompletionHighlights({
  elementIds,
  reducedMotion,
}: AskCompletionHighlightsProps) {
  const [boxes, setBoxes] = useState<HighlightTarget[]>([]);
  const idsKey = elementIds.join("|");

  useLayoutEffect(() => {
    if (elementIds.length === 0) {
      return;
    }
    const next: HighlightTarget[] = [];
    for (const id of elementIds) {
      const node = document.querySelector(`[data-element-id="${id}"]`);
      if (!node) continue;
      const rect = node.getBoundingClientRect();
      next.push({
        id,
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      });
    }
    if (next.length === 0) {
      return;
    }
    let cancelled = false;
    const raf = window.requestAnimationFrame(() => {
      if (cancelled) return;
      setBoxes(next);
    });
    const timer = window.setTimeout(() => {
      if (!cancelled) setBoxes([]);
    }, reducedMotion ? 400 : 900);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [idsKey, reducedMotion, elementIds]);

  if (elementIds.length === 0 || boxes.length === 0 || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <>
      {boxes.map((box) => (
        <div
          key={box.id}
          className={cn(
            "pointer-events-none fixed z-[55] rounded-[2px] ring-1 ring-[#0A0A0A]/20",
            reducedMotion
              ? "bg-[rgba(10,10,10,0.06)]"
              : "animate-[ask-complete-wash_850ms_ease-out_forwards] bg-[rgba(10,10,10,0.06)]",
          )}
          style={{
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
          }}
        />
      ))}
    </>,
    document.body,
  );
}