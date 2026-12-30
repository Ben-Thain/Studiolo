"use client";

import { useEffect, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "motion/react";
import { useClientMounted } from "@/hooks/use-client-mounted";
import {
  MOBILE_LIST_STAGGER_MAX_DELAY_S,
  MOBILE_LIST_STAGGER_MAX_ROWS,
  MOBILE_LIST_STAGGER_STEP_S,
  NAV_SPRING,
} from "@/lib/motion/ios";
import { cn } from "@/lib/utils";
import { useMobileScrollRoot } from "./mobile-scroll-root";

const COLLAPSE_AT = 56;
const EXPAND_BELOW = 40;

function resolveScrollElement(
  explicit: RefObject<HTMLElement | null> | null,
): HTMLElement | Window | null {
  if (explicit?.current) return explicit.current;
  if (typeof window === "undefined") return null;
  return window;
}

export function MobileIosLargeTitle({
  title,
  action,
  className,
  scrollRoot,
  /** Tailwind top offset for compact bar below parent chrome (e.g. `top-16`, `top-11`). */
  compactTop = "top-16",
}: {
  title: ReactNode;
  action?: ReactNode;
  className?: string;
  scrollRoot?: RefObject<HTMLElement | null>;
  compactTop?: string;
}) {
  const ctxRoot = useMobileScrollRoot();
  const root = scrollRoot ?? ctxRoot;
  const reduce = useReducedMotion();
  const [collapsed, setCollapsed] = useState(false);
  const mounted = useClientMounted();

  useEffect(() => {
    const target = resolveScrollElement(root ?? null);
    if (!target) return;

    const read = () => {
      const y =
        target instanceof Window
          ? target.scrollY
          : (target as HTMLElement).scrollTop;
      setCollapsed((prev) => {
        if (prev) return y > EXPAND_BELOW;
        return y > COLLAPSE_AT;
      });
    };
    read();
    target.addEventListener("scroll", read, { passive: true });
    return () => target.removeEventListener("scroll", read);
  }, [root]);

  const compactBar = (
    <div
      className={cn(
        "fixed inset-x-0 z-[19] min-[900px]:hidden",
        compactTop,
        collapsed
          ? "pointer-events-auto opacity-100"
          : "pointer-events-none opacity-0",
        "transition-opacity duration-200 motion-reduce:transition-none",
      )}
      aria-hidden={!collapsed}
    >
      <div className="bloub-frost flex h-11 items-center border-b border-[#EBEBEF] bg-white px-4">
        <h1 className="min-w-0 flex-1 truncate text-center text-[17px] font-semibold leading-[22px] text-ink">
          {title}
        </h1>
        {action ? (
          <div className="absolute right-2 flex items-center">{action}</div>
        ) : null}
      </div>
    </div>
  );

  return (
    <>
      {mounted ? createPortal(compactBar, document.body) : null}

      <div className={cn("min-[900px]:hidden", className)}>
        <motion.div
          initial={false}
          animate={
            reduce
              ? undefined
              : collapsed
                ? { opacity: 0.72, y: -6, scale: 0.96 }
                : { opacity: 1, y: 0, scale: 1 }
          }
          transition={NAV_SPRING}
          className="mb-6 origin-top-left"
        >
          <div className="flex items-start justify-between gap-3">
            <h1 className="min-w-0 text-[34px] font-semibold leading-[41px] tracking-[-0.03em] text-ink">
              {title}
            </h1>
            {action ? <div className="shrink-0">{action}</div> : null}
          </div>
        </motion.div>
      </div>
    </>
  );
}

export function useHomeShellScrollFrost(setFrosted: (v: boolean) => void) {
  useEffect(() => {
    const read = () => setFrosted(window.scrollY > COLLAPSE_AT);
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, [setFrosted]);
}

export const mobileTapRowClass =
  "mobile-tap-row pressable touch-manipulation [-webkit-tap-highlight-color:transparent] active:bg-[#F5F5F7]";

export function mobileListStagger(
  index: number,
  reduce: boolean | null,
  options?: { listKey?: string },
) {
  if (reduce) return {};
  if (
    options?.listKey &&
    typeof window !== "undefined" &&
    sessionStorage.getItem(`studiolo:list-seen:${options.listKey}`)
  ) {
    return {};
  }
  if (index >= MOBILE_LIST_STAGGER_MAX_ROWS) {
    if (
      options?.listKey &&
      typeof window !== "undefined" &&
      index === MOBILE_LIST_STAGGER_MAX_ROWS
    ) {
      sessionStorage.setItem(`studiolo:list-seen:${options.listKey}`, "1");
    }
    return {};
  }
  const delay = Math.min(
    index * MOBILE_LIST_STAGGER_STEP_S,
    MOBILE_LIST_STAGGER_MAX_DELAY_S,
  );
  return {
    initial: { opacity: 0, y: 6 },
    animate: { opacity: 1, y: 0 },
    transition: {
      ...NAV_SPRING,
      delay,
    },
  };
}