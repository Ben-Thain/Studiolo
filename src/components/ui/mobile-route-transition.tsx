"use client";

import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { usePhoneViewport } from "@/hooks/use-phone-viewport";
import { MOTION_MS, NAV_SPRING } from "@/lib/motion/ios";

/**
 * Directional push / cross-fade for mobile route changes.
 */
export function MobileRouteTransition({
  children,
  mode = "sibling",
}: {
  children: ReactNode;
  mode?: "push" | "sibling";
}) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const phone = usePhoneViewport();

  if (!phone) return children;

  const isPush = mode === "push";

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        className="min-h-0 min-w-0 flex-1"
        initial={
          reduce
            ? false
            : isPush
              ? { opacity: 0.96, x: 28 }
              : { opacity: 0.94 }
        }
        animate={{ opacity: 1, x: 0 }}
        exit={
          reduce
            ? undefined
            : isPush
              ? { opacity: 0.96, x: -20 }
              : { opacity: 0.94 }
        }
        transition={
          isPush
            ? NAV_SPRING
            : { duration: MOTION_MS.tabCrossfade, ease: [0.22, 1, 0.36, 1] }
        }
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}