"use client";

import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { usePhoneViewport } from "@/hooks/use-phone-viewport";
import { resolveMobileTransitionMode } from "@/lib/navigation/mobile-transition-mode";
import { MOTION_MS, NAV_SPRING } from "@/lib/motion/ios";
import { cn } from "@/lib/utils";

/**
 * Directional push / cross-fade for mobile route changes.
 */
export function MobileRouteTransition({
  children,
  mode = "auto",
  className,
}: {
  children: ReactNode;
  mode?: "push" | "sibling" | "auto";
  className?: string;
}) {
  const pathname = usePathname();
  const phone = usePhoneViewport();
  const reduce = useReducedMotion();
  const [previousPath, setPreviousPath] = useState(pathname);
  const transitionMode =
    mode === "auto"
      ? resolveMobileTransitionMode(previousPath, pathname)
      : mode;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- previous path for push vs cross-fade
    setPreviousPath(pathname);
  }, [pathname]);

  if (!phone) {
    return <div className={cn("min-h-0 min-w-0 flex-1", className)}>{children}</div>;
  }

  const isPush = transitionMode === "push";

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        className={cn("min-h-0 min-w-0 flex-1", className)}
        initial={
          reduce ? false : isPush ? { opacity: 0.96, x: 28 } : { opacity: 0.94 }
        }
        animate={{ opacity: 1, x: 0 }}
        exit={
          reduce ? undefined : isPush ? { opacity: 0.96, x: -20 } : { opacity: 0.94 }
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