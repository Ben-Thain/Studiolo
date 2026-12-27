"use client";

import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
} from "motion/react";
import { IOS_SHEET_SPRING, iosTapHaptic } from "@/lib/motion/ios";
import { mobileHaptic } from "@/lib/motion/haptics";
import { Palette, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useClientMounted } from "@/hooks/use-client-mounted";
import { AskLimitDialog } from "@/components/sites/ask/ask-limit-dialog";
import { BLOUB_COLORS, BLOUB_COPY, BLOUB_SHAPES } from "@/lib/agent/copy";
import { usePhoneViewport } from "@/hooks/use-phone-viewport";
import { cn } from "@/lib/utils";
import { useAgent } from "./agent-provider";
import { BloubCustomiserSheet } from "./bloub-customiser-sheet";
import { BloubPressTrigger } from "./bloub-press-trigger";
import { BloubAvatar } from "./bloub-avatar";

function Composer({
  compact = false,
  autoFocus = false,
}: {
  compact?: boolean;
  autoFocus?: boolean;
}) {
  const { send, sending, draft, setDraft } = useAgent();
  return (
    <form
      aria-label={BLOUB_COPY.landmark}
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        void send(draft);
      }}
    >
      <textarea
        value={draft}
        autoFocus={autoFocus}
        rows={1}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            void send(draft);
          }
        }}
        placeholder={
          compact ? BLOUB_COPY.placeholderShort : BLOUB_COPY.placeholder
        }
        className="max-h-24 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-3 text-[16px] leading-5 text-ink outline-none placeholder:text-ink-3 min-[900px]:text-[15px]"
      />
      <button
        type="submit"
        disabled={sending || !draft.trim()}
        aria-label={BLOUB_COPY.send}
        className="pressable inline-flex size-8 items-center justify-center rounded-full bg-[#F2F2F5] text-ink disabled:opacity-40"
      >
        ↑
      </button>
    </form>
  );
}

function Stream() {
  const { messages, undo, confirm, sending, setDraft, setOpen } = useAgent();
  const reduce = useReducedMotion();
  if (messages.length === 0) {
    return (
      <p className="px-1 text-[15px] leading-6 text-ink-3">{BLOUB_COPY.empty}</p>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {messages.map((message) => (
        <motion.div
          key={message.id}
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
        >
          {message.role === "user" ? (
            <div className="ml-8 rounded-[22px] bg-[#F2F2F5] px-4 py-3 text-[15px] leading-6 text-ink">
              {message.text}
            </div>
          ) : (
            <div className="space-y-3">
              {message.text ? (
                <p className="text-[15px] leading-6 text-ink">{message.text}</p>
              ) : null}
              {message.undoToken ? (
                <motion.button
                  type="button"
                  initial={reduce ? false : { opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  disabled={message.undoState === "undone"}
                  onClick={() => {
                    mobileHaptic(10);
                    void undo(message.id);
                  }}
                  className="pressable inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#F2F2F5] px-3 text-[13px] text-ink-2"
                >
                  ↩ {message.undoState === "undone" ? BLOUB_COPY.undone : BLOUB_COPY.undo}
                </motion.button>
              ) : null}
              {message.confirm ? (
                <motion.div
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-[18px] border border-[#EBEBEF] p-4"
                >
                  <p className="text-[15px] font-medium text-ink">
                    {message.confirm.title}
                  </p>
                  <p className="mt-1 text-[13px] leading-5 text-ink-3">
                    {message.confirm.subtitle}
                  </p>
                  {message.confirm.preview ? (
                    <p className="mt-3 text-[15px] leading-6 text-ink">
                      {message.confirm.tool === "send_client_reply"
                        ? `“${message.confirm.preview}”`
                        : message.confirm.preview}
                    </p>
                  ) : null}
                  {message.confirm.state === "pending" ? (
                    <div className="mt-4 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          mobileHaptic(10);
                          void confirm(message.id);
                        }}
                        className="pressable inline-flex min-h-11 items-center rounded-full bg-ink px-4 text-[14px] font-medium text-white"
                      >
                        {message.confirm.primaryLabel}
                      </button>
                      {message.confirm.secondaryHref ? (
                        <a
                          href={message.confirm.secondaryHref}
                          className="pressable inline-flex min-h-11 items-center rounded-full border border-[#EBEBEF] px-4 text-[14px] text-ink"
                        >
                          {message.confirm.secondaryLabel}
                        </a>
                      ) : message.confirm.secondaryLabel ? (
                        <button
                          type="button"
                          onClick={() => {
                            setDraft(message.confirm?.preview ?? "");
                            setOpen(true);
                          }}
                          className="pressable inline-flex min-h-11 items-center rounded-full border border-[#EBEBEF] px-4 text-[14px] text-ink"
                        >
                          {message.confirm.secondaryLabel}
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <p className="mt-3 text-[13px] text-ink-3">
                      {message.confirm.state === "confirmed"
                        ? "Confirmed"
                        : "Couldn't complete that."}
                    </p>
                  )}
                </motion.div>
              ) : null}
            </div>
          )}
        </motion.div>
      ))}
      {sending ? (
        <p className="text-[13px] text-ink-3">{BLOUB_COPY.thinking}</p>
      ) : null}
    </div>
  );
}

function Customiser() {
  const { prefs, setPrefs, customiserOpen, setCustomiserOpen } = useAgent();
  const reduce = useReducedMotion();
  const show = customiserOpen;
  return (
    <AnimatePresence>
      {show ? (
        <motion.div
          initial={reduce ? false : { opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? undefined : { opacity: 0, y: -6 }}
          className="flex flex-col items-center gap-3 pb-2"
        >
          <motion.div
            key={`${prefs.color}-${prefs.shape}`}
            initial={reduce ? false : { scale: 0.92, opacity: 0.6 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={IOS_SHEET_SPRING}
          >
            <BloubAvatar
              size={88}
              color={prefs.color}
              shape={prefs.shape}
              state="idle"
              follow
            />
          </motion.div>
          <div className="flex items-center gap-2">
            {BLOUB_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Colour ${color}`}
                onClick={() => {
                  mobileHaptic(8);
                  setPrefs({ ...prefs, color });
                }}
                className={cn(
                  "pressable size-5 rounded-full border",
                  prefs.color.toUpperCase() === color
                    ? "border-ink"
                    : "border-transparent",
                )}
                style={{ background: color }}
              />
            ))}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {BLOUB_SHAPES.map((shape) => (
              <button
                key={shape}
                type="button"
                onClick={() => {
                  mobileHaptic(8);
                  setPrefs({ ...prefs, shape });
                }}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[12px]",
                  prefs.shape === shape
                    ? "bg-[#F2F2F5] text-ink"
                    : "text-ink-3",
                )}
              >
                {shape}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setCustomiserOpen(false)}
            className="pressable text-[13px] text-ink-3"
          >
            Done
          </button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function BloubMobileSheet({
  reduce,
  subtitle,
  setCustomiserOpen,
  onClose,
}: {
  reduce: boolean;
  subtitle: string;
  setCustomiserOpen: (open: boolean) => void;
  onClose: () => void;
}) {
  const dragControls = useDragControls();
  const mounted = useClientMounted();
  if (!mounted) return null;

  const sheet = (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center min-[900px]:hidden"
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduce ? undefined : { opacity: 0 }}
    >
      <button
        type="button"
        aria-label={BLOUB_COPY.close}
        className="absolute inset-0 bg-[var(--scrim)]"
        onClick={onClose}
      />
      <motion.div
        role="dialog"
        aria-modal
        aria-label={BLOUB_COPY.landmark}
        drag={reduce ? false : "y"}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.02, bottom: 0.42 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 96 || info.velocity.y > 520) {
            iosTapHaptic(8);
            onClose();
          }
        }}
        initial={reduce ? false : { y: "100%" }}
        animate={{ y: 0 }}
        exit={reduce ? undefined : { y: "100%" }}
        transition={IOS_SHEET_SPRING}
        data-no-swipe-back=""
        className="relative flex h-[94dvh] max-h-[94dvh] w-full shrink-0 flex-col overflow-hidden rounded-t-[24px] bg-white shadow-dialog"
      >
        <div
          data-no-swipe-back=""
          className="shrink-0 cursor-grab touch-none px-4 pt-3 pb-1 active:cursor-grabbing"
          style={{ touchAction: "none" }}
          onPointerDown={(event) => dragControls.start(event)}
        >
          <div className="mx-auto h-[5px] w-9 rounded-full bg-[#EBEBEF]" />
        </div>
        <header className="pointer-events-none flex h-12 shrink-0 items-center px-1 pb-1">
          <button
            type="button"
            aria-label={BLOUB_COPY.close}
            onClick={onClose}
            className="pressable pointer-events-auto inline-flex size-11 items-center justify-center"
          >
            <X size={20} />
          </button>
          <div className="pointer-events-auto flex min-w-0 flex-1 flex-col items-center justify-center">
            <BloubPressTrigger size={32} />
            <p className="pointer-events-none mt-0.5 text-[16px] font-medium text-ink">
              {BLOUB_COPY.name}
            </p>
            <p className="pointer-events-none text-[12px] text-ink-3">{subtitle}</p>
          </div>
          <button
            type="button"
            aria-label={BLOUB_COPY.palette}
            onClick={() => {
              mobileHaptic(8);
              setCustomiserOpen(true);
            }}
            className="pressable pointer-events-auto inline-flex size-11 items-center justify-center"
          >
            <Palette size={18} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-3">
          <Stream />
        </div>
        <div className="shrink-0 px-4 pt-1 pb-[max(12px,env(safe-area-inset-bottom,0px))]">
          <div className="bloub-frost rounded-full px-4">
            <Composer compact autoFocus />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );

  return createPortal(sheet, document.body);
}

export function AgentChrome() {
  const phone = usePhoneViewport();
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const {
    open,
    setOpen,
    toggle,
    prefs,
    bloubState,
    customiserOpen,
    setCustomiserOpen,
    context,
    limitOpen,
    setLimitOpen,
    enableTestingOverride,
    setDraft,
  } = useAgent();
  const hide =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/s/") ||
    pathname.startsWith("/p/");
  const inSite = Boolean(context.siteId);
  const subtitle = context.siteName ?? (inSite ? "This site" : "Studiolo");

  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onPrefill = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (typeof detail === "string") setDraft(detail);
    };
    window.addEventListener("studiolo-open-bloub", onOpen);
    window.addEventListener("studiolo-bloub-prefill", onPrefill);
    return () => {
      window.removeEventListener("studiolo-open-bloub", onOpen);
      window.removeEventListener("studiolo-bloub-prefill", onPrefill);
    };
  }, [setDraft, setOpen]);

  useEffect(() => {
    const root = document.documentElement;
    if (open && !phone) root.dataset.bloubOpen = "1";
    else delete root.dataset.bloubOpen;
    return () => {
      delete root.dataset.bloubOpen;
    };
  }, [open, phone]);

  useEffect(() => {
    const html = document.documentElement;
    if ((open || customiserOpen) && phone) html.dataset.bloubSheet = "1";
    else delete html.dataset.bloubSheet;
    return () => {
      delete html.dataset.bloubSheet;
    };
  }, [open, phone, customiserOpen]);

  if (hide) return null;

  return (
    <>
      {!open && !phone ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-6">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label={BLOUB_COPY.landmark}
            className="bloub-frost pointer-events-auto flex h-12 w-full max-w-[420px] items-center gap-3 rounded-full px-3"
          >
            <BloubAvatar
              size={26}
              color={prefs.color}
              shape={prefs.shape}
              state={bloubState}
            />
            <span className="flex-1 text-left text-[15px] text-ink-3">
              {BLOUB_COPY.placeholder}
            </span>
            <span className="text-[12px] text-ink-3">⌘K</span>
          </button>
        </div>
      ) : null}

      {!open && phone && !inSite ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(12px+env(safe-area-inset-bottom,0px))] z-40 flex items-end gap-2 px-6">
          <BloubPressTrigger
            size={28}
            className="bloub-frost pointer-events-auto size-12 rounded-full"
            onTap={() => {
              iosTapHaptic();
              setOpen(true);
            }}
          />
          <button
            type="button"
            onClick={() => {
              iosTapHaptic();
              setOpen(true);
            }}
            className="pressable bloub-frost pointer-events-auto flex h-12 min-w-0 flex-1 items-center rounded-full px-4 text-left text-[15px] text-ink-3 touch-manipulation"
          >
            {BLOUB_COPY.placeholderCompact}
          </button>
        </div>
      ) : null}

      <AnimatePresence>
        {open && !phone ? (
          <motion.aside
            initial={reduce ? false : { x: 28, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduce ? undefined : { x: 28, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            className="fixed inset-y-0 right-0 z-50 flex w-[400px] flex-col border-l border-[#EBEBEF] bg-white"
          >
            <header className="flex h-14 items-center gap-2 px-4">
              <BloubAvatar
                size={28}
                color={prefs.color}
                shape={prefs.shape}
                state={bloubState}
              />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium text-ink">{BLOUB_COPY.name}</p>
              </div>
              <button
                type="button"
                aria-label={BLOUB_COPY.palette}
                onClick={() => setCustomiserOpen(!customiserOpen)}
                className="inline-flex size-11 items-center justify-center text-ink-2"
              >
                <Palette size={18} />
              </button>
              <button
                type="button"
                aria-label={BLOUB_COPY.close}
                onClick={() => setOpen(false)}
                className="inline-flex size-11 items-center justify-center text-ink"
              >
                <X size={18} />
              </button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
              <Customiser />
              <Stream />
            </div>
            <div className="px-4 py-3">
              <div className="rounded-full bg-[#F2F2F5] px-4">
                <Composer autoFocus />
              </div>
            </div>
          </motion.aside>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {open && phone ? (
          <BloubMobileSheet
            reduce={reduce ?? false}
            subtitle={subtitle}
            setCustomiserOpen={setCustomiserOpen}
            onClose={() => setOpen(false)}
          />
        ) : null}
      </AnimatePresence>

      <BloubCustomiserSheet />

      <AskLimitDialog
        open={limitOpen}
        onClose={() => setLimitOpen(false)}
        showTestingContinue
        onContinueTesting={() => {
          enableTestingOverride();
          setLimitOpen(false);
        }}
      />
      <button type="button" className="sr-only" onClick={toggle}>
        Toggle Bloub
      </button>
    </>
  );
}

export function openBloub(prefill?: string) {
  window.dispatchEvent(new Event("studiolo-open-bloub"));
  if (prefill) {
    window.dispatchEvent(
      new CustomEvent("studiolo-bloub-prefill", { detail: prefill }),
    );
  }
}
