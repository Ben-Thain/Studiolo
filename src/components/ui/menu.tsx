"use client";

import {
  cloneElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { createPortal } from "react-dom";
import { MOTION_MS } from "@/lib/motion/ios";
import { cn } from "@/lib/utils";
import { focusableElements } from "./focus";
import { placeFloating, type FloatingBox } from "./position";
import { useClient } from "./use-client";

export type MenuItem = {
  type?: "item";
  id: string;
  label: string;
  icon?: ReactNode;
  kbd?: string;
  destructive?: boolean;
  disabled?: boolean;
  hint?: string;
  onSelect?: () => void;
  forceState?: "hover" | "active" | "focus" | "disabled";
};

export type MenuSeparator = { type: "separator"; id: string };

export type MenuEntry = MenuItem | MenuSeparator;

type TriggerProps = ButtonHTMLAttributes<HTMLButtonElement>;

type MenuProps = {
  trigger: ReactElement<TriggerProps>;
  items: MenuEntry[];
  align?: "start" | "end";
  defaultOpen?: boolean;
  inline?: boolean;
  panelClassName?: string;
  boxedKbd?: boolean;
  onOpenChange?: (open: boolean) => void;
};

function isItem(entry: MenuEntry): entry is MenuItem {
  return entry.type !== "separator";
}

function sameBox(current: FloatingBox | null, next: FloatingBox) {
  return (
    current?.top === next.top &&
    current.left === next.left &&
    current.maxHeight === next.maxHeight
  );
}

export function Menu({
  trigger,
  items,
  align = "end",
  defaultOpen = false,
  inline = false,
  panelClassName,
  boxedKbd = false,
  onOpenChange,
}: MenuProps) {
  const [open, setOpen] = useState(defaultOpen);
  const setOpenState = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };
  const mounted = useClient();
  const skipFocus = useRef(defaultOpen);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [box, setBox] = useState<FloatingBox | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const buffer = useRef("");
  const bufferTimer = useRef<number | null>(null);
  const menuId = useId();
  const generatedTriggerId = useId();
  const triggerId = trigger.props.id ?? generatedTriggerId;
  const enabled = items.filter(isItem).filter((item) => !item.disabled);

  function closeMenu(restore = true) {
    if (restore) {
      rootRef.current?.querySelector<HTMLElement>("button")?.focus();
    }
    setOpenState(false);
  }

  function move(delta: number) {
    if (enabled.length === 0) return;
    const index = Math.max(
      0,
      enabled.findIndex((item) => item.id === activeId),
    );
    const next = enabled[(index + delta + enabled.length) % enabled.length];
    setActiveId(next.id);
    document.getElementById(`${menuId}-${next.id}`)?.focus();
  }

  function select(item: MenuItem) {
    if (item.disabled) return;
    item.onSelect?.();
    closeMenu();
  }

  function focusFromTrigger(backward: boolean) {
    const triggerButton = rootRef.current?.querySelector<HTMLElement>("button");
    if (!triggerButton) return;
    const itemsInPage = focusableElements(document.body).filter(
      (element) => !menuRef.current?.contains(element),
    );
    const index = itemsInPage.indexOf(triggerButton);
    const next = itemsInPage[index + (backward ? -1 : 1)];
    setOpenState(false);
    next?.focus();
  }

  function onMenuKey(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      const first = enabled[0];
      if (first) {
        setActiveId(first.id);
        document.getElementById(`${menuId}-${first.id}`)?.focus();
      }
    } else if (event.key === "End") {
      event.preventDefault();
      const last = enabled[enabled.length - 1];
      if (last) {
        setActiveId(last.id);
        document.getElementById(`${menuId}-${last.id}`)?.focus();
      }
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const item = enabled.find((entry) => entry.id === activeId);
      if (item) select(item);
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeMenu();
    } else if (event.key === "Tab") {
      event.preventDefault();
      focusFromTrigger(event.shiftKey);
    } else if (event.key.length === 1 && /\S/.test(event.key)) {
      event.preventDefault();
      buffer.current = (buffer.current + event.key).toLowerCase();
      if (bufferTimer.current) window.clearTimeout(bufferTimer.current);
      bufferTimer.current = window.setTimeout(() => {
        buffer.current = "";
      }, 500);
      const match = enabled.find((item) =>
        item.label.toLowerCase().startsWith(buffer.current),
      );
      if (match) {
        setActiveId(match.id);
        document.getElementById(`${menuId}-${match.id}`)?.focus();
      }
    }
  }

  useLayoutEffect(() => {
    if (!open || inline) return;
    function update() {
      const anchor = rootRef.current?.querySelector("button");
      const panel = menuRef.current;
      if (!anchor || !panel) return;
      const next = placeFloating({
        trigger: anchor.getBoundingClientRect(),
        panel: { width: panel.offsetWidth, height: panel.offsetHeight },
        gap: 4,
        align,
        viewport: { width: window.innerWidth, height: window.innerHeight },
      });
      setBox((current) => (sameBox(current, next) ? current : next));
    }
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, align, mounted, inline]);

  const didFocus = useRef(false);

  useEffect(() => {
    if (!open) {
      didFocus.current = false;
      return;
    }
    if ((!inline && !box) || didFocus.current) return;
    didFocus.current = true;
    if (skipFocus.current) {
      skipFocus.current = false;
      return;
    }
    const first = enabled[0];
    // With every item disabled, focus the menu itself so Escape and Tab
    // still work from the keyboard.
    if (first) document.getElementById(`${menuId}-${first.id}`)?.focus();
    else menuRef.current?.focus();
  }, [open, box, inline, menuId, enabled]);

  useEffect(() => {
    if (!open || inline) return;
    function onPointer(event: globalThis.MouseEvent) {
      const target = event.target as Node;
      if (
        rootRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      closeMenu(false);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [open, inline]);

  const triggerNode = cloneElement(trigger, {
    id: triggerId,
    "aria-haspopup": "menu" as const,
    "aria-expanded": open,
    "aria-controls": open ? menuId : undefined,
    onClick: (event: ReactMouseEvent<HTMLButtonElement>) => {
      trigger.props.onClick?.(event);
      if (open) {
        setOpenState(false);
        return;
      }
      setActiveId(enabled[0]?.id ?? null);
      setOpenState(true);
    },
  });

  const panel = (
    <motion.div
      ref={menuRef}
      id={menuId}
      role="menu"
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{
        opacity: 0,
        scale: 0.98,
        transition: { duration: 0.1 },
      }}
      transition={{ duration: MOTION_MS.fadeIn }}
      data-inline={inline ? "menu" : undefined}
      aria-orientation="vertical"
      aria-labelledby={triggerId}
      tabIndex={-1}
      onKeyDown={onMenuKey}
      style={
        inline
          ? { position: "static" }
          : {
              position: "fixed",
              top: box?.top ?? 0,
              left: box?.left ?? 0,
              maxHeight: box?.maxHeight ?? "calc(100dvh - 16px)",
              visibility: box ? "visible" : "hidden",
              overflowY: "auto",
            }
      }
      className={cn(
        "z-40 min-w-[180px] rounded-pop border border-line bg-bg p-1 shadow-pop",
        inline && "w-max",
        panelClassName,
      )}
    >
      {items.map((entry) =>
        entry.type === "separator" ? (
          <div key={entry.id} role="separator" className="my-1 h-px bg-line" />
        ) : (
          <button
            key={entry.id}
            id={`${menuId}-${entry.id}`}
            type="button"
            role="menuitem"
            tabIndex={entry.id === activeId ? 0 : -1}
            disabled={entry.disabled || entry.forceState === "disabled"}
            data-force-state={entry.forceState}
            onClick={() => select(entry)}
            onMouseEnter={() => {
              if (!entry.disabled) setActiveId(entry.id);
            }}
            className={cn(
              "flex w-full items-center gap-2 rounded-control-inner px-2 text-left",
              entry.hint
                ? "h-auto py-2 text-base leading-6 sm:text-[13px] sm:leading-5"
                : "h-11 text-base leading-6 sm:h-9 sm:text-[13px] sm:leading-5",
              "active:bg-fill-selected",
              entry.disabled || entry.forceState === "disabled"
                ? "text-ink-4"
                : entry.destructive
                  ? "text-error"
                  : "text-ink",
              entry.id === activeId && !entry.disabled && "bg-fill-selected",
            )}
          >
            {entry.icon ? (
              <span className="inline-flex [&>svg]:size-5 sm:[&>svg]:size-4">
                {entry.icon}
              </span>
            ) : (
              <span className="size-5 sm:size-4" />
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate">{entry.label}</span>
              {entry.hint ? (
                <span className="mt-0.5 block text-xs leading-4 font-normal text-ink-3">
                  {entry.hint}
                </span>
              ) : null}
            </span>
            {entry.kbd ? (
              <kbd
                className={
                  boxedKbd
                    ? "rounded border border-line px-1.5 py-px text-[11px] leading-4 text-ink-2"
                    : "text-xs text-ink-3"
                }
              >
                {entry.kbd}
              </kbd>
            ) : null}
          </button>
        ),
      )}
    </motion.div>
  );

  return (
    <div ref={rootRef} className="relative">
      {triggerNode}
      {open && inline ? panel : null}
      {mounted
        ? createPortal(
            <AnimatePresence>
              {open && !inline ? panel : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </div>
  );
}
