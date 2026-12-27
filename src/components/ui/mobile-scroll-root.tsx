"use client";

import {
  createContext,
  useContext,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";

const MobileScrollRootContext = createContext<RefObject<HTMLElement | null> | null>(
  null,
);

export function MobileScrollRootProvider({
  children,
  scrollRef,
}: {
  children: ReactNode;
  scrollRef: RefObject<HTMLElement | null>;
}) {
  return (
    <MobileScrollRootContext.Provider value={scrollRef}>
      {children}
    </MobileScrollRootContext.Provider>
  );
}

export function useMobileScrollRoot() {
  return useContext(MobileScrollRootContext);
}

/** Site shell attaches scroll ref to `<main>`. */
export function useMainScrollRef() {
  return useRef<HTMLElement | null>(null);
}