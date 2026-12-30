"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { createPortal } from "react-dom";
import { useClientMounted } from "@/hooks/use-client-mounted";
import { BLOUB_COLORS, BLOUB_COPY, BLOUB_SHAPES } from "@/lib/agent/copy";
import { MOTION_MS, SHEET_SPRING } from "@/lib/motion/ios";
import { mobileHaptic } from "@/lib/motion/haptics";
import { cn } from "@/lib/utils";
import { useAgent } from "./agent-provider";
import { BloubAvatar } from "./bloub-avatar";

export function BloubCustomiserSheet() {
  const { customiserOpen, setCustomiserOpen, prefs, setPrefs } = useAgent();
  const reduce = useReducedMotion();
  const mounted = useClientMounted();

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {customiserOpen ? (
        <motion.div
          className="fixed inset-0 z-[60] flex min-[900px]:hidden"
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduce ? undefined : { opacity: 0 }}
        >
          <button
            type="button"
            aria-label={BLOUB_COPY.close}
            className="absolute inset-0 bg-[var(--scrim)]"
            onClick={() => setCustomiserOpen(false)}
          />
          <motion.div
            role="dialog"
            aria-modal
            aria-label={BLOUB_COPY.palette}
            initial={reduce ? false : { y: "100%" }}
            animate={{ y: 0 }}
            exit={reduce ? undefined : { y: "100%" }}
            transition={SHEET_SPRING}
            className="relative mt-auto flex h-[100dvh] w-full flex-col bg-white"
          >
            <header className="flex h-14 shrink-0 items-center justify-end px-4 pt-[max(0px,env(safe-area-inset-top))]">
              <button
                type="button"
                onClick={() => setCustomiserOpen(false)}
                className="pressable inline-flex min-h-11 items-center rounded-full px-4 text-[16px] font-medium text-ink"
              >
                Done
              </button>
            </header>
            <div className="flex flex-1 flex-col items-center justify-center gap-8 px-6 pb-[max(24px,env(safe-area-inset-bottom))]">
              <motion.div
                initial={false}
                animate={{ opacity: 1 }}
                transition={{ duration: MOTION_MS.fadeIn }}
              >
                <BloubAvatar
                  size={120}
                  color={prefs.color}
                  shape={prefs.shape}
                  state="idle"
                  expression="happy"
                  follow
                />
              </motion.div>
              <motion.div
                role="radiogroup"
                aria-label="Bloub colour"
                className="flex flex-wrap justify-center gap-3"
                initial={false}
              >
                {BLOUB_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    role="radio"
                    aria-checked={prefs.color.toUpperCase() === color}
                    aria-label={`Colour ${color}`}
                    onClick={() => {
                      mobileHaptic(8);
                      setPrefs({ ...prefs, color });
                    }}
                    className={cn(
                      "pressable size-9 rounded-full border-2 touch-manipulation select-none",
                      prefs.color.toUpperCase() === color
                        ? "border-ink"
                        : "border-transparent",
                    )}
                    style={{ background: color }}
                  />
                ))}
              </motion.div>
              <div
                role="radiogroup"
                aria-label="Bloub shape"
                className="flex w-full max-w-[390px] flex-nowrap justify-center gap-1 overflow-x-auto px-6 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {BLOUB_SHAPES.map((shape) => (
                  <button
                    key={shape}
                    type="button"
                    role="radio"
                    aria-checked={prefs.shape === shape}
                    onClick={() => {
                      mobileHaptic(8);
                      setPrefs({ ...prefs, shape });
                    }}
                    className={cn(
                      "pressable shrink-0 rounded-full px-3 py-2 text-[13px] capitalize touch-manipulation select-none",
                      prefs.shape === shape
                        ? "bg-[#F2F2F5] text-ink"
                        : "text-ink-3",
                    )}
                  >
                    {shape}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}