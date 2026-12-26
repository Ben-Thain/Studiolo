"use client";

import { useEffect, useRef } from "react";
import type { EditorCommand } from "@/editor/command-types";
import type { AskAction } from "@/lib/ask/schema";

export type AskMotionItem = {
  id: string;
  action: AskAction;
  commands: EditorCommand[];
  delayMs?: number;
};

type AskMotionPlayerProps = {
  queue: AskMotionItem[];
  onApply: (commands: EditorCommand[]) => void | Promise<void>;
  onQueueDrained?: () => void;
  reducedMotion: boolean;
  pauseBetweenMs?: number;
};

/**
 * Plays mapped Ask actions one at a time, optionally pausing between applies.
 */
export function AskMotionPlayer({
  queue,
  onApply,
  onQueueDrained,
  reducedMotion,
  pauseBetweenMs = 280,
}: AskMotionPlayerProps) {
  const cursorRef = useRef(0);
  const runningRef = useRef(false);
  const onApplyRef = useRef(onApply);
  const onQueueDrainedRef = useRef(onQueueDrained);

  useEffect(() => {
    onApplyRef.current = onApply;
  }, [onApply]);
  useEffect(() => {
    onQueueDrainedRef.current = onQueueDrained;
  }, [onQueueDrained]);

  useEffect(() => {
    if (queue.length === 0) cursorRef.current = 0;
  }, [queue.length]);

  const queueKey = queue.map((item) => item.id).join("|");

  useEffect(() => {
    if (runningRef.current) return;
    if (cursorRef.current >= queue.length) return;

    let cancelled = false;
    runningRef.current = true;

    (async () => {
      while (cursorRef.current < queue.length && !cancelled) {
        const item = queue[cursorRef.current]!;
        await onApplyRef.current(item.commands);
        cursorRef.current += 1;
        if (cancelled) break;
        const delay = reducedMotion ? 0 : (item.delayMs ?? pauseBetweenMs);
        if (delay > 0 && cursorRef.current < queue.length) {
          await new Promise<void>((resolve) => {
            window.setTimeout(resolve, delay);
          });
        }
      }
      runningRef.current = false;
      if (!cancelled && cursorRef.current >= queue.length && queue.length > 0) {
        onQueueDrainedRef.current?.();
      }
    })();

    return () => {
      cancelled = true;
      runningRef.current = false;
    };
  }, [queueKey, queue, reducedMotion, pauseBetweenMs]);

  return null;
}