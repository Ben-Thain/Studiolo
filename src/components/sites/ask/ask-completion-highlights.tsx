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
  perimeter: number;
};

type AskCompletionHighlightsProps = {
  elementIds: string[];
  previewUndoIds?: string[];
  reducedMotion: boolean;
};

function measureTargets(ids: string[]): HighlightTarget[] {
  const next: HighlightTarget[] = [];
  for (const id of ids) {
    const node = document.querySelector(`[data-element-id="${id}"]`);
    if (!node) continue;
    const rect = node.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    next.push({
      id,
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
      perimeter: 2 * (rect.width + rect.height),
    });
  }
  return next;
}

export function AskCompletionHighlights({
  elementIds,
  previewUndoIds = [],
  reducedMotion,
}: AskCompletionHighlightsProps) {
  const [traceBoxes, setTraceBoxes] = useState<HighlightTarget[]>([]);
  const [previewBoxes, setPreviewBoxes] = useState<HighlightTarget[]>([]);
  const traceKey = elementIds.join("|");
  const previewKey = previewUndoIds.join("|");

  useLayoutEffect(() => {
    if (elementIds.length === 0) {
      const clear = window.requestAnimationFrame(() => setTraceBoxes([]));
      return () => window.cancelAnimationFrame(clear);
    }
    const next = measureTargets(elementIds);
    if (next.length === 0) return;
    let cancelled = false;
    const raf = window.requestAnimationFrame(() => {
      if (!cancelled) setTraceBoxes(next);
    });
    const timer = window.setTimeout(() => {
      if (!cancelled) setTraceBoxes([]);
    }, reducedMotion ? 400 : 950);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [traceKey, reducedMotion, elementIds]);

  useLayoutEffect(() => {
    if (previewUndoIds.length === 0) {
      const clear = window.requestAnimationFrame(() => setPreviewBoxes([]));
      return () => window.cancelAnimationFrame(clear);
    }
    const id = window.requestAnimationFrame(() => {
      setPreviewBoxes(measureTargets(previewUndoIds));
    });
    return () => window.cancelAnimationFrame(id);
  }, [previewKey, previewUndoIds]);

  if (typeof document === "undefined") return null;
  if (traceBoxes.length === 0 && previewBoxes.length === 0) return null;

  return createPortal(
    <>
      {traceBoxes.map((box) => (
        <svg
          key={`trace-${box.id}`}
          className={cn(
            "pointer-events-none fixed z-[55] overflow-visible",
            !reducedMotion && "animate-[ask-perimeter-fade_950ms_ease-out_forwards]",
          )}
          style={{
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
          }}
          aria-hidden
        >
          <rect
            x={0.75}
            y={0.75}
            width={Math.max(0, box.width - 1.5)}
            height={Math.max(0, box.height - 1.5)}
            fill="none"
            stroke="#0A0A0A"
            strokeWidth={1.5}
            strokeDasharray={box.perimeter}
            className={
              reducedMotion
                ? undefined
                : "animate-[ask-perimeter-draw_600ms_cubic-bezier(0.22,1,0.36,1)_forwards]"
            }
            style={
              reducedMotion
                ? { strokeDashoffset: 0 }
                : { strokeDashoffset: box.perimeter }
            }
          />
        </svg>
      ))}
      {previewBoxes.map((box) => (
        <div
          key={`preview-${box.id}`}
          className="pointer-events-none fixed z-[54] rounded-[2px] border border-dashed border-[#0A0A0A]/35"
          style={{
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
          }}
          aria-hidden
        />
      ))}
    </>,
    document.body,
  );
}