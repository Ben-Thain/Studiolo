"use client";

import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { createPortal } from "react-dom";
import { MOTION_MS, SHEET_SPRING } from "@/lib/motion/ios";
import { focusableElements, trapTab } from "./focus";

type SheetProps = {
  open?: boolean;
  onClose?: () => void;
  title: ReactNode;
  meta?: string;
  children?: ReactNode;
  inline?: boolean;
  /** Focus the title instead of the first field. */
  initialFocus?: "title" | "auto";
};

function SheetPanel({
  title,
  meta,
  children,
  labelledBy,
  inline,
  panelRef,
  handleRef,
  focusTitle,
}: {
  title: ReactNode;
  meta?: string;
  children?: ReactNode;
  labelledBy: string;
  inline?: boolean;
  panelRef?: Ref<HTMLDivElement>;
  handleRef?: Ref<HTMLDivElement>;
  focusTitle?: boolean;
}) {
  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal={inline ? undefined : true}
      aria-labelledby={labelledBy}
      data-inline={inline ? "sheet" : undefined}
      className="flex max-h-[calc(100dvh-24px)] flex-col overflow-hidden rounded-t-sheet bg-bg shadow-dialog"
    >
      <div
        ref={handleRef}
        data-sheet-handle=""
        className="shrink-0 px-6 pt-2 touch-none"
        style={{ touchAction: "none" }}
      >
        <div className="flex h-5 items-center justify-center">
          <span className="h-[5px] w-9 rounded-full bg-line" />
        </div>
        <h2
          id={labelledBy}
          tabIndex={focusTitle ? -1 : undefined}
          data-autofocus={focusTitle ? "" : undefined}
          className="mt-1 text-lg leading-6 font-medium text-ink outline-none"
        >
          {title}
        </h2>
        {meta ? (
          <p className="mt-1 text-sm leading-5 text-ink-3">{meta}</p>
        ) : null}
      </div>
      <div className="mx-6 mt-4 shrink-0 border-t border-line" />
      <div
        data-sheet-body=""
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-4 pb-[max(16px,env(safe-area-inset-bottom))]"
      >
        {children}
      </div>
    </div>
  );
}

export function Sheet({
  open = false,
  onClose,
  title,
  meta,
  children,
  inline = false,
  initialFocus = "auto",
}: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const drag = useRef<{ y: number; time: number; pointer: number } | null>(
    null,
  );
  const y = useMotionValue(0);
  const reduce = useReducedMotion();
  const [exitHold, setExitHold] = useState(false);
  const present = open || exitHold;
  const titleId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- exit latch while open
      setExitHold(true);
    } else if (reduce) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- skip exit when reduced motion
      setExitHold(false);
    }
  }, [open, reduce]);

  useEffect(() => {
    if (!open) y.set(0);
  }, [open, y]);

  useEffect(() => {
    if (!open || !present || inline) return;
    const panel = panelRef.current;
    const root = document.getElementById("app-root");
    const previously = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const phone =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(max-width: 899px)").matches;
    if (phone) document.documentElement.dataset.mobileSheet = "1";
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
      delete document.documentElement.dataset.mobileSheet;
      root?.removeAttribute("inert");
      previously?.focus();
    };
  }, [open, present, inline]);

  useEffect(() => {
    if (!open || !present || inline) return;
    const handle = handleRef.current;
    if (!handle) return;

    function finish(dy: number, dt: number) {
      const height = panelRef.current?.offsetHeight ?? 0;
      const velocity = dt > 0 ? dy / dt : 0;
      const shouldClose =
        dy > 96 || (height > 0 && dy > height * 0.25) || velocity > 0.5;
      if (shouldClose) {
        onCloseRef.current?.();
        y.set(0);
        return;
      }
      if (reduce) {
        y.set(0);
        return;
      }
      animate(y, 0, SHEET_SPRING);
    }

    function stop() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    }
    function onDown(event: PointerEvent) {
      if (event.button !== 0) return;
      try {
        handle?.setPointerCapture?.(event.pointerId);
      } catch {
        // jsdom does not implement pointer capture.
      }
      drag.current = {
        y: event.clientY,
        time: event.timeStamp,
        pointer: event.pointerId,
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    }
    function onMove(event: PointerEvent) {
      if (!drag.current || drag.current.pointer !== event.pointerId) return;
      const raw = event.clientY - drag.current.y;
      y.set(raw > 0 ? raw : raw * 0.18);
    }
    function onUp(event: PointerEvent) {
      if (!drag.current || drag.current.pointer !== event.pointerId) return;
      const dy = Math.max(0, event.clientY - drag.current.y);
      const dt = event.timeStamp - drag.current.time;
      drag.current = null;
      stop();
      finish(dy, dt > 0 ? dt : 0);
    }
    function onCancel(event: PointerEvent) {
      if (!drag.current || drag.current.pointer !== event.pointerId) return;
      drag.current = null;
      stop();
      finish(0, 1);
    }

    handle.addEventListener("pointerdown", onDown);
    return () => {
      handle.removeEventListener("pointerdown", onDown);
      stop();
    };
  }, [open, inline, reduce, y]);

  const panel = (
    <SheetPanel
      title={title}
      meta={meta}
      labelledBy={titleId}
      inline={inline}
      panelRef={inline ? undefined : panelRef}
      handleRef={inline ? undefined : handleRef}
      focusTitle={initialFocus === "title"}
    >
      {children}
    </SheetPanel>
  );

  if (inline) return panel;
  if (!present || typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence onExitComplete={() => !open && setExitHold(false)}>
      {open ? (
        <div className="fixed inset-y-0 left-0 z-40 flex w-screen max-w-[100vw] items-end overflow-x-hidden">
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-[var(--scrim)]"
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: MOTION_MS.fadeIn }}
            onMouseDown={() => onClose?.()}
          />
          <div className="relative w-full max-w-[100vw] min-w-0">
            <motion.div
              style={{ y }}
              initial={reduce ? false : { y: "100%" }}
              animate={{ y: 0 }}
              exit={reduce ? undefined : { y: "100%" }}
              transition={SHEET_SPRING}
            >
              {panel}
            </motion.div>
          </div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}