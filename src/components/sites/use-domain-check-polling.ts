"use client";

import { useEffect, useRef } from "react";
import {
  DOMAIN_CHECK_POLL_WINDOW_MS,
  domainCheckPollDelaysMs,
} from "@/lib/domains/check-polling";

export function useDomainCheckPolling({
  enabled,
  resetKey,
  onPoll,
}: {
  enabled: boolean;
  resetKey: number;
  onPoll: () => void | Promise<void>;
}) {
  const indexRef = useRef(0);
  const startedRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hiddenRef = useRef(false);
  const onPollRef = useRef(onPoll);
  useEffect(() => {
    onPollRef.current = onPoll;
  }, [onPoll]);

  useEffect(() => {
    const clear = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = null;
    };

    const schedule = () => {
      clear();
      if (!enabled || hiddenRef.current) return;
      const elapsed = Date.now() - startedRef.current;
      if (elapsed >= DOMAIN_CHECK_POLL_WINDOW_MS) return;
      const delay = domainCheckPollDelaysMs()[indexRef.current];
      if (delay == null) return;
      const remainingWindow = DOMAIN_CHECK_POLL_WINDOW_MS - elapsed;
      const wait = Math.min(delay, remainingWindow);
      timerRef.current = setTimeout(() => {
        indexRef.current += 1;
        void onPollRef.current();
        schedule();
      }, wait);
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenRef.current = true;
        clear();
        return;
      }
      hiddenRef.current = false;
      schedule();
    };

    indexRef.current = 0;
    startedRef.current = Date.now();
    hiddenRef.current = document.visibilityState === "hidden";
    if (enabled) schedule();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clear();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [enabled, resetKey]);
}
