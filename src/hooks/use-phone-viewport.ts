"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 899px)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getPhoneSnapshot() {
  return window.matchMedia(QUERY).matches;
}

function getPhoneServerSnapshot() {
  return false;
}

/** True when viewport width is below 900px (mobile shell breakpoint). */
export function usePhoneViewport(): boolean {
  return useSyncExternalStore(
    subscribe,
    getPhoneSnapshot,
    getPhoneServerSnapshot,
  );
}