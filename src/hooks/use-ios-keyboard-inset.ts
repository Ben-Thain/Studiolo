"use client";

import { useEffect, useState } from "react";

export type IosVisualViewportMetrics = {
  /** Pixels of software keyboard covering the layout viewport. */
  keyboardInset: number;
  /** Visual viewport offset from the layout viewport top (iOS Safari URL bar drift). */
  offsetTop: number;
};

const INITIAL: IosVisualViewportMetrics = { keyboardInset: 0, offsetTop: 0 };

/**
 * Tracks iOS Safari keyboard geometry via Visual Viewport API.
 * Updates are batched with requestAnimationFrame to avoid layout thrash.
 */
export function useIosKeyboardInset(active = true): IosVisualViewportMetrics {
  const [metrics, setMetrics] = useState<IosVisualViewportMetrics>(INITIAL);

  useEffect(() => {
    if (!active || typeof window === "undefined") return;

    const viewport = window.visualViewport;
    if (!viewport) return;

    let frame = 0;
    let previous = INITIAL;

    const measure = () => {
      const keyboardInset = Math.max(
        0,
        window.innerHeight - viewport.height - viewport.offsetTop,
      );
      const next = { keyboardInset, offsetTop: viewport.offsetTop };
      if (
        next.keyboardInset === previous.keyboardInset &&
        next.offsetTop === previous.offsetTop
      ) {
        return;
      }
      previous = next;
      setMetrics(next);
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };

    schedule();
    viewport.addEventListener("resize", schedule);
    viewport.addEventListener("scroll", schedule);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", schedule);
      viewport.removeEventListener("scroll", schedule);
    };
  }, [active]);

  return active ? metrics : INITIAL;
}

/**
 * Locks document scroll while a full-screen overlay (e.g. Bloub sheet) is open.
 * Restores the previous scroll position on release.
 */
export function useBodyScrollLock(locked: boolean) {
  useEffect(() => {
    if (!locked || typeof window === "undefined") return;

    const scrollY = window.scrollY;
    const { body, documentElement } = document;
    const prev = {
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyWidth: body.style.width,
      bodyOverflow: body.style.overflow,
      htmlOverflow: documentElement.style.overflow,
    };

    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.width = "100%";
    body.style.overflow = "hidden";
    documentElement.style.overflow = "hidden";

    return () => {
      body.style.position = prev.bodyPosition;
      body.style.top = prev.bodyTop;
      body.style.width = prev.bodyWidth;
      body.style.overflow = prev.bodyOverflow;
      documentElement.style.overflow = prev.htmlOverflow;
      window.scrollTo(0, scrollY);
    };
  }, [locked]);
}