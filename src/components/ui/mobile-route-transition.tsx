"use client";

import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { usePhoneViewport } from "@/hooks/use-phone-viewport";
import { IOS_SNAPPY_SPRING } from "@/lib/motion/ios";

/**
 * Subtle cross-fade / slide for sibling mobile dock tabs and shallow navigations.
 */
export function MobileRouteTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const phone = usePhoneViewport();

  if (!phone) return children;

  return (
    <motion.div
      key={pathname}
      className="min-h-0 min-w-0 flex-1"
      initial={
        reduce ? false : { opacity: 0.94, x: 6 }
      }
      animate={{ opacity: 1, x: 0 }}
      transition={IOS_SNAPPY_SPRING}
    >
      {children}
    </motion.div>
  );
}