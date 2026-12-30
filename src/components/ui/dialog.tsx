"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import { MOTION_MS, SHEET_SPRING } from "@/lib/motion/ios";
import { cn } from "@/lib/utils";
import { focusableElements, trapTab } from "./focus";
import { useClient } from "./use-client";

type DialogProps = {
  open?: boolean;
  onClose?: () => void;
  title: ReactNode;
  lead?: string;
  children?: ReactNode;
  actions?: ReactNode;
  inline?: boolean;
  /**
   * Where focus goes on close when nothing had focus before opening (a
   * dialog opened by the URL, e.g. /sites?new=1), instead of the page body.
   */
  returnFocus?: () => HTMLElement | null | undefined;
  /** Extra classes on the panel (width). The default panel is 440px. */
  panelClassName?: string;
  /** Desktop top offset. Default is 200px, matching the smaller dialogs. */
  topClassName?: string;
};

function DialogPanel({
  title,
  lead,
  children,
  actions,
  labelledBy,
  inline,
  panelRef,
  panelClassName,
}: {
  title: ReactNode;
  lead?: string;
  children?: ReactNode;
  actions?: ReactNode;
  labelledBy: string;
  inline?: boolean;
  panelRef?: Ref<HTMLDivElement>;
  panelClassName?: string;
}) {
  const descriptionId = useId();
  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal={inline ? undefined : true}
      aria-labelledby={labelledBy}
      aria-describedby={lead ? descriptionId : undefined}
      data-inline={inline ? "dialog" : undefined}
      className={cn(
        "relative w-[440px] max-w-full rounded-[22px] bg-bg p-6 shadow-dialog max-[479px]:w-[calc(100vw-32px)]",
        panelClassName,
      )}
    >
      <h2 id={labelledBy} className="text-lg leading-6 font-medium text-ink">
        {title}
      </h2>
      {lead ? (
        <p id={descriptionId} className="mt-2 text-sm leading-5 text-ink-2">
          {lead}
        </p>
      ) : null}
      {children}
      {actions ? (
        <div className="mt-6 flex justify-end gap-2 max-[479px]:flex-col max-[479px]:items-stretch [&>button]:max-[479px]:w-full">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

export function Dialog({
  open = false,
  onClose,
  title,
  lead,
  children,
  actions,
  inline = false,
  returnFocus,
  panelClassName,
  topClassName = "[@media(min-width:900px)_and_(min-height:720px)]:pt-[200px]",
}: DialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const returnFocusRef = useRef(returnFocus);
  const titleId = useId();
  const client = useClient();
  const reduce = useReducedMotion();
  const shown = open && client;
  const [exitHold, setExitHold] = useState(false);
  const present = shown || exitHold;

  useEffect(() => {
    onCloseRef.current = onClose;
    returnFocusRef.current = returnFocus;
  });

  useEffect(() => {
    // Keep the portal mounted through exit animations after `shown` becomes false.
    if (shown) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- exit latch while open
      setExitHold(true);
    } else if (reduce) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- skip exit when reduced motion
      setExitHold(false);
    }
  }, [shown, reduce]);

  useEffect(() => {
    if (!shown || !present || inline) return;
    const panel = panelRef.current;
    const root = document.getElementById("app-root");
    const previously = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (root) root.setAttribute("inert", "");
    if (panel) {
      const initial =
        panel.querySelector<HTMLElement>("[data-autofocus]") ??
        focusableElements(panel)[0];
      initial?.focus();
    }
    function onKey(event: KeyboardEvent) {
      if (!panel) return;
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current?.();
      } else {
        trapTab(event, panel);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      root?.removeAttribute("inert");
      const back =
        previously && previously !== document.body && previously.isConnected
          ? previously
          : returnFocusRef.current?.();
      back?.focus();
    };
  }, [shown, present, inline]);

  if (inline) {
    return (
      <DialogPanel
        title={title}
        lead={lead}
        labelledBy={titleId}
        actions={actions}
        inline
      >
        {children}
      </DialogPanel>
    );
  }

  if (!present) return null;

  return createPortal(
    <AnimatePresence onExitComplete={() => !shown && setExitHold(false)}>
      {shown ? (
        <motion.div
          key="dialog-layer"
          className={cn(
            "fixed inset-0 z-40 flex items-center justify-center p-4 [@media(min-width:900px)_and_(min-height:720px)]:items-start",
            topClassName,
          )}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduce ? undefined : { opacity: 0 }}
          transition={{ duration: MOTION_MS.fadeIn }}
        >
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-[var(--scrim)]"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: MOTION_MS.fadeIn }}
            onMouseDown={() => onClose?.()}
          />
          <motion.div
            initial={reduce ? false : { opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, scale: 0.98 }}
            transition={SHEET_SPRING}
          >
            <DialogPanel
              title={title}
              lead={lead}
              labelledBy={titleId}
              actions={actions}
              panelRef={panelRef}
              panelClassName={panelClassName}
            >
              {children}
            </DialogPanel>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}