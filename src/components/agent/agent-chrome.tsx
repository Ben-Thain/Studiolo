"use client";

import {
  AnimatePresence,
  motion,
  useDragControls,
  useReducedMotion,
} from "motion/react";
import { IOS_SHEET_SPRING, iosTapHaptic } from "@/lib/motion/ios";
import { mobileHaptic } from "@/lib/motion/haptics";
import { ArrowUp, ChevronDown, Palette, Undo2, X } from "lucide-react";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useClientMounted } from "@/hooks/use-client-mounted";
import {
  useBodyScrollLock,
  useIosKeyboardInset,
} from "@/hooks/use-ios-keyboard-inset";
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
  const { send, sending, draft, setDraft, setComposerFocused } = useAgent();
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
        onFocus={() => setComposerFocused(true)}
        onBlur={() => setComposerFocused(false)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            void send(draft);
          }
        }}
        placeholder={
          compact ? BLOUB_COPY.placeholderShort : BLOUB_COPY.placeholder
        }
        className="max-h-24 min-h-11 min-w-0 flex-1 resize-none bg-transparent py-3 text-[16px] leading-[1.45] text-[#111111] outline-none placeholder:text-ink-3 min-[900px]:text-[15px]"
      />
      <button
        type="submit"
        disabled={sending || !draft.trim()}
        aria-label={BLOUB_COPY.send}
        className="pressable inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-[#F2F2F5] text-ink disabled:opacity-40"
      >
        <ArrowUp size={17} strokeWidth={2} aria-hidden />
      </button>
    </form>
  );
}

function Stream({ mobile = false }: { mobile?: boolean }) {
  const { messages, undo, confirm, sending, setDraft, setOpen } = useAgent();
  const reduce = useReducedMotion();
  if (messages.length === 0) {
    return (
      <p
        className={cn(
          "px-1 text-[16px] leading-[1.45] text-ink-3",
          mobile && "pt-2 text-center",
        )}
      >
        {BLOUB_COPY.empty}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {messages.map((message) => (
        <motion.div
          key={message.id}
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
        >
          {message.role === "user" ? (
            <div
              className={cn(
                "rounded-[20px] bg-[#F2F2F5] px-4 py-[14px] text-[16px] leading-[1.45] text-[#111111]",
                mobile ? "ml-10" : "ml-8",
              )}
            >
              {message.text}
            </div>
          ) : (
            <div className="space-y-3">
              {message.text ? (
                <div
                  className={cn(
                    mobile
                      ? "rounded-[20px] bg-[#F2F2F5] px-4 py-[14px] text-[16px] leading-[1.45] text-[#111111]"
                      : "text-[15px] leading-6 text-ink",
                  )}
                >
                  {message.text}
                </div>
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
                  className="pressable inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#F2F2F5] px-3 text-[13px] text-ink-2"
                >
                  <Undo2 size={14} strokeWidth={1.75} aria-hidden />
                  {message.undoState === "undone" ? BLOUB_COPY.undone : BLOUB_COPY.undo}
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
              expression="happy"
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

function FrostIconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="pressable pointer-events-auto inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-black/[0.06] bg-white/80 text-ink backdrop-blur-md"
    >
      {children}
    </button>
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
  const { keyboardInset, offsetTop } = useIosKeyboardInset(true);
  useBodyScrollLock(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const composerPad = 112;
  const safeBottom = "max(12px, env(safe-area-inset-bottom, 0px))";
  const composerBottom = `calc(${safeBottom} + ${keyboardInset}px)`;
  const scrollChevronBottom = `calc(${safeBottom} + ${keyboardInset}px + 72px)`;

  const updateScrollHint = useCallback(() => {
    const node = scrollRef.current;
    if (!node) return;
    const distance = node.scrollHeight - node.scrollTop - node.clientHeight;
    setShowScrollDown(distance > 72);
  }, []);

  const { messages } = useAgent();

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    updateScrollHint();
    node.addEventListener("scroll", updateScrollHint, { passive: true });
    return () => node.removeEventListener("scroll", updateScrollHint);
  }, [updateScrollHint]);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  const scrollToBottom = () => {
    const node = scrollRef.current;
    if (!node) return;
    node.scrollTo({ top: node.scrollHeight, behavior: "smooth" });
  };

  if (!mounted) return null;

  const sheet = (
    <motion.div
      className="fixed inset-0 z-50 overflow-hidden bg-white min-[900px]:hidden"
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduce ? undefined : { opacity: 0 }}
      data-no-swipe-back=""
    >
      <motion.div
        role="dialog"
        aria-modal
        aria-label={BLOUB_COPY.landmark}
        drag={reduce ? false : "y"}
        dragControls={dragControls}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0.02, bottom: 0.18 }}
        onDragEnd={(_, info) => {
          if (info.offset.y > 120 || info.velocity.y > 520) {
            iosTapHaptic(8);
            onClose();
          }
        }}
        initial={reduce ? false : { y: 24, opacity: 0.98 }}
        animate={{ y: 0, opacity: 1 }}
        exit={reduce ? undefined : { y: "100%" }}
        transition={IOS_SHEET_SPRING}
        className="relative flex h-full w-full flex-col overflow-hidden bg-white"
      >
        <header
          className="pointer-events-none fixed inset-x-0 z-20 flex items-start justify-between px-3 pb-2 pt-[max(8px,env(safe-area-inset-top,0px))]"
          style={{ top: offsetTop }}
          data-no-swipe-back=""
          onPointerDown={(event) => dragControls.start(event)}
        >
          <FrostIconButton
            label={BLOUB_COPY.close}
            onClick={() => {
              iosTapHaptic(8);
              onClose();
            }}
          >
            <X size={20} />
          </FrostIconButton>
          <div className="pointer-events-auto flex min-w-0 max-w-[58%] flex-1 flex-col items-center gap-1 px-2">
            <motion.div
              data-no-swipe-back=""
              className="bloub-frost flex max-w-full shrink-0 items-center gap-2.5 rounded-full py-1.5 pl-2 pr-4"
            >
              <span className="inline-flex shrink-0 items-center justify-center overflow-visible">
                <BloubPressTrigger
                  size={28}
                  className="pointer-events-auto !size-9 shrink-0"
                />
              </span>
              <span className="truncate text-[16px] font-medium leading-none text-ink">
                {BLOUB_COPY.name}
              </span>
            </motion.div>
            <p className="pointer-events-none max-w-full truncate text-center text-[12px] text-ink-3">
              {subtitle}
            </p>
          </div>
          <FrostIconButton
            label={BLOUB_COPY.palette}
            onClick={() => {
              mobileHaptic(8);
              setCustomiserOpen(true);
            }}
          >
            <Palette size={18} />
          </FrostIconButton>
        </header>

        <div
          ref={scrollRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-[calc(max(8px,env(safe-area-inset-top,0px))+5.75rem)]"
          style={{ paddingBottom: composerPad + 16 }}
        >
          <Stream mobile />
        </div>

        {showScrollDown ? (
          <button
            type="button"
            aria-label="Scroll to latest"
            onClick={scrollToBottom}
            className="pressable pointer-events-auto fixed right-5 z-30 inline-flex size-11 items-center justify-center rounded-full border border-black/[0.06] bg-white/80 text-ink backdrop-blur-md"
            style={{
              bottom: scrollChevronBottom,
              transition: "bottom 180ms ease-out",
            }}
          >
            <ChevronDown size={20} />
          </button>
        ) : null}

        <div
          className="pointer-events-none fixed inset-x-0 z-30 px-4"
          style={{
            bottom: composerBottom,
            transition: "bottom 180ms ease-out",
          }}
        >
          <div className="pointer-events-auto rounded-[24px] border border-black/[0.08] bg-white/90 px-4 shadow-[0_8px_32px_-12px_rgba(17,17,17,0.22)] backdrop-blur-md">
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
    bloubExpression,
    sheetPop,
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
              expression={bloubExpression}
            />
            <span className="flex-1 text-left text-[15px] text-ink-3">
              {BLOUB_COPY.placeholder}
            </span>
            <span className="text-[12px] text-ink-3">Cmd+K</span>
          </button>
        </div>
      ) : null}

      {!open && phone && !inSite ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(12px+env(safe-area-inset-bottom,0px))] z-40 flex items-end gap-2.5 px-5">
          <BloubPressTrigger
            size={26}
            className="bloub-frost pointer-events-auto size-12 shrink-0 items-center justify-center overflow-visible rounded-full"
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
            className="pressable bloub-frost pointer-events-auto flex h-12 min-w-0 flex-1 items-center rounded-full px-4 text-left text-[16px] text-ink-3 touch-manipulation"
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
                expression={bloubExpression}
                pop={sheetPop}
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
