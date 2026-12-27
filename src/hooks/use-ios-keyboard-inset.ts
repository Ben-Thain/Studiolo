"use client";

import { useEffect, useState } from "react";

/**
 * iOS Safari keyboard inset from Visual Viewport API.
 * Resets window scroll drift while the software keyboard is open.
 */
export function useIosKeyboardInset(): number {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const viewport = window.visualViewport;
    if (!viewport) return;

    const update = () => {
      const keyboardInset = Math.max(
        0,
        window.innerHeight - viewport.height - viewport.offsetTop,
      );
      setInset(keyboardInset);
      if (keyboardInset > 0 && window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
    };

    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, []);

  return inset;
}