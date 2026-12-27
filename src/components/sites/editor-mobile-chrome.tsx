"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { IconButton } from "@/components/ui/icon-button";
import { Segmented } from "@/components/ui/segmented";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { siteMobileFloatingBottomCss } from "@/lib/site-shell/mobile-chrome";
import { FONT_FAMILIES, SIZE_STEPS } from "@/editor/fonts";
import { ensureFontFace } from "@/lib/editor/load-font";
import type { EditorCommand } from "@/editor/command-types";
import type { EditorElement, SaveStatus } from "@/editor/types";
import { cn } from "@/lib/utils";

export function MobileSaveStatus({
  status,
  onRetry,
}: {
  status: SaveStatus;
  onRetry?: () => void;
}) {
  const copy =
    status === "saving"
      ? "Saving…"
      : status === "error"
        ? "Couldn't save · Retry"
        : status === "offline"
          ? "Offline — changes kept on this device"
          : "Saved";
  return (
    <p className="border-b border-line py-1 text-center text-xs leading-4 text-ink-3">
      {status === "error" && onRetry ? (
        <button type="button" className="text-ink-3 underline" onClick={onRetry}>
          {copy}
        </button>
      ) : (
        copy
      )}
    </p>
  );
}

export function MobileUndoChip({
  visible,
  onUndo,
  tabBarVisible,
}: {
  visible: boolean;
  onUndo: () => void;
  tabBarVisible: boolean;
}) {
  if (!visible) return null;
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4"
      style={{ bottom: siteMobileFloatingBottomCss(tabBarVisible, 52) }}
    >
      <button
        type="button"
        onClick={onUndo}
        className="pointer-events-auto inline-flex h-9 items-center rounded-full bg-ink px-4 text-sm font-medium text-bg shadow-dialog"
      >
        Undo
      </button>
    </div>
  );
}

export function MobileBlockActionBar({
  element,
  onEdit,
  onReplace,
  onMoveUp,
  onMoveDown,
  onDelete,
  onAsk,
  onUnselect,
  tabBarVisible,
}: {
  element: EditorElement;
  onEdit: () => void;
  onReplace: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  onAsk: () => void;
  onUnselect: () => void;
  tabBarVisible: boolean;
}) {
  const primary =
    element.type === "image"
      ? { label: "Replace", onClick: onReplace }
      : element.type === "text"
        ? { label: "Edit", onClick: onEdit }
        : null;
  const itemClass =
    "inline-flex min-h-11 min-w-[4.5rem] shrink-0 items-center justify-center rounded-full px-4 text-[13px] font-medium text-[#0A0A0A] transition-colors active:bg-black/[0.06]";
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center px-4"
      style={{ bottom: siteMobileFloatingBottomCss(tabBarVisible, 8) }}
    >
      <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-black/[0.08] bg-white/95 p-1 shadow-[0_8px_32px_rgba(10,10,10,0.12)] backdrop-blur-sm">
        <button
          type="button"
          aria-label="Unselect block"
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-[#525252] transition-colors active:bg-black/[0.06]"
          onClick={onUnselect}
        >
          <Icon name="plus" size={18} className="rotate-45" />
        </button>
        {primary ? (
          <button type="button" className={itemClass} onClick={primary.onClick}>
            {primary.label}
          </button>
        ) : null}
        <button type="button" className={itemClass} onClick={onAsk}>
          Ask
        </button>
        <button type="button" className={itemClass} onClick={onMoveUp}>
          Move up
        </button>
        <button type="button" className={itemClass} onClick={onMoveDown}>
          Move down
        </button>
        <button
          type="button"
          className={cn(itemClass, "text-[#B91C1C]")}
          onClick={onDelete}
        >
          Delete
        </button>
      </div>
    </div>
  );
}

export function MobileSelectionToolbar({
  element,
  onFont,
  onSize,
  onAlign,
  onLink,
  onHide,
  onReplace,
  onAlt,
  onDelete,
}: {
  element: EditorElement;
  onFont: () => void;
  onSize: () => void;
  onAlign: () => void;
  onLink: () => void;
  onHide: () => void;
  onReplace: () => void;
  onAlt: () => void;
  onDelete: () => void;
}) {
  const text = element.type === "text";
  const image = element.type === "image";
  const tools = text
    ? [
        { label: "Font", onClick: onFont },
        { label: "Size", onClick: onSize },
        { label: "Align", onClick: onAlign },
        { label: "Link", onClick: onLink },
        { label: "Hide", onClick: onHide },
        { label: "Delete", onClick: onDelete },
      ]
    : image
      ? [
          { label: "Replace", onClick: onReplace },
          { label: "Alt text", onClick: onAlt },
          { label: "Link", onClick: onLink },
          { label: "Hide", onClick: onHide },
          { label: "Delete", onClick: onDelete },
        ]
      : [{ label: "Delete", onClick: onDelete }];

  return (
    <div className="flex h-11 shrink-0 items-stretch gap-1 overflow-x-auto border-t border-line bg-bg px-2">
      {tools.map((tool) => (
        <button
          key={tool.label}
          type="button"
          onClick={tool.onClick}
          className="inline-flex min-h-11 shrink-0 items-center rounded-control px-3 text-sm font-medium text-ink"
        >
          {tool.label}
        </button>
      ))}
    </div>
  );
}

export function MobileAskPill({
  onAsk,
  tabBarVisible,
}: {
  onAsk: () => void;
  tabBarVisible: boolean;
}) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-30 flex justify-center px-4"
      style={{ bottom: siteMobileFloatingBottomCss(tabBarVisible, 12) }}
    >
      <button
        type="button"
        onClick={onAsk}
        className="pointer-events-auto inline-flex h-10 items-center rounded-full border border-black/[0.08] bg-[#FFFFFF] px-5 text-[13px] font-medium text-[#0A0A0A] shadow-[0_4px_20px_rgba(10,10,10,0.10)] active:bg-black/[0.04]"
      >
        Ask
      </button>
    </div>
  );
}

export function MobileEditorQuickActions({
  onLayers,
  onAdd,
  tabBarVisible,
}: {
  onLayers: () => void;
  onAdd: () => void;
  tabBarVisible: boolean;
}) {
  return (
    <div
      className="pointer-events-none fixed right-3 z-30 flex flex-col gap-2"
      style={{ bottom: siteMobileFloatingBottomCss(tabBarVisible, 12) }}
    >
      <button
        type="button"
        aria-label="Layers"
        onClick={onLayers}
        className="pointer-events-auto inline-flex size-10 items-center justify-center rounded-full border border-black/[0.08] bg-[#FFFFFF] text-[#0A0A0A] shadow-[0_4px_16px_rgba(10,10,10,0.08)]"
      >
        <Icon name="layers" size={18} />
      </button>
      <button
        type="button"
        aria-label="Add block"
        onClick={onAdd}
        className="pointer-events-auto inline-flex size-10 items-center justify-center rounded-full border border-black/[0.08] bg-[#111111] text-white shadow-[0_4px_16px_rgba(10,10,10,0.12)]"
      >
        <Icon name="plus" size={20} />
      </button>
    </div>
  );
}

export function MobileTextEditSheet({
  open,
  value,
  onClose,
  onSave,
}: {
  open: boolean;
  value: string;
  onClose: () => void;
  onSave: (text: string) => void;
}) {
  return (
    <MobileBottomSheet open={open} onClose={onClose} title="Edit text">
      <MobileTextEditBody value={value} onSave={onSave} onClose={onClose} />
    </MobileBottomSheet>
  );
}

function MobileTextEditBody({
  value,
  onSave,
  onClose,
}: {
  value: string;
  onSave: (text: string) => void;
  onClose: () => void;
}) {
  return (
    <div className="space-y-4">
      <textarea
        id="mobile-text-edit"
        className="min-h-32 w-full rounded-[10px] border border-black/[0.08] bg-[#FFFFFF] p-3 text-base leading-6 text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ink/20"
        defaultValue={value}
      />
      <Button
        className="w-full"
        size="touch"
        onClick={() => {
          const area = document.getElementById(
            "mobile-text-edit",
          ) as HTMLTextAreaElement | null;
          onSave(area?.value ?? "");
          onClose();
        }}
      >
        Done
      </Button>
    </div>
  );
}

export function MobileAddSheet({
  open,
  onClose,
  onText,
  onImage,
}: {
  open: boolean;
  onClose: () => void;
  onText: () => void;
  onImage: () => void;
}) {
  return (
    <MobileBottomSheet open={open} onClose={onClose} title="Add">
      <ul>
        <li>
          <button
            type="button"
            className="flex h-14 w-full items-center gap-4 border-b border-line px-6 text-base text-ink"
            onClick={() => {
              onText();
              onClose();
            }}
          >
            <Icon name="text" size={20} className="text-ink-2" />
            Text box
          </button>
        </li>
        <li>
          <button
            type="button"
            className="flex h-14 w-full items-center gap-4 border-b border-line px-6 text-base text-ink"
            onClick={() => {
              onImage();
              onClose();
            }}
          >
            <Icon name="image" size={20} className="text-ink-2" />
            Image
          </button>
        </li>
      </ul>
      <p className="px-6 py-4 text-xs leading-4 text-ink-3">
        Adds to both layouts
      </p>
    </MobileBottomSheet>
  );
}

export function MobileFontSheet({
  open,
  value,
  onClose,
  onPick,
}: {
  open: boolean;
  value: string;
  onClose: () => void;
  onPick: (font: string) => void;
}) {
  return (
    <MobileBottomSheet
      open={open}
      onClose={onClose}
      title="Font"
      meta="Example list. A change applies to both layouts."
    >
      <div className="flex justify-end px-6 pb-2">
        <button
          type="button"
          className="text-sm text-ink-3"
          onClick={onClose}
        >
          Cancel
        </button>
      </div>
      <ul>
        {FONT_FAMILIES.map((family) => (
          <li key={family}>
            <button
              type="button"
              className="flex h-14 w-full items-center justify-between border-b border-line px-6 text-base text-ink"
              style={{ fontFamily: family }}
              onClick={() => {
                ensureFontFace(family);
                onPick(family);
                onClose();
              }}
            >
              {family}
              {value === family ? <Icon name="check" size={18} /> : null}
            </button>
          </li>
        ))}
      </ul>
    </MobileBottomSheet>
  );
}

export function MobileSizeSheet({
  open,
  value,
  onClose,
  onPick,
}: {
  open: boolean;
  value: number;
  onClose: () => void;
  onPick: (size: number) => void;
}) {
  return (
    <MobileBottomSheet open={open} onClose={onClose} title="Size">
      <ul>
        {SIZE_STEPS.map((step) => (
          <li key={step}>
            <button
              type="button"
              className="flex h-14 w-full items-center justify-between border-b border-line px-6 text-base tabular text-ink"
              onClick={() => {
                onPick(step);
                onClose();
              }}
            >
              {step}
              {value === step ? <Icon name="check" size={18} /> : null}
            </button>
          </li>
        ))}
      </ul>
    </MobileBottomSheet>
  );
}

export function MobileAlignSheet({
  open,
  value,
  onClose,
  onPick,
}: {
  open: boolean;
  value: string;
  onClose: () => void;
  onPick: (align: string) => void;
}) {
  return (
    <MobileBottomSheet open={open} onClose={onClose} title="Align">
      <div className="px-6 pb-6">
        <Segmented
          label="Alignment"
          value={value}
          options={[
            { value: "left", label: "Left" },
            { value: "center", label: "Centre" },
            { value: "right", label: "Right" },
          ]}
          onChange={(next) => {
            onPick(next);
            onClose();
          }}
        />
      </div>
    </MobileBottomSheet>
  );
}

export function MobileLinkSheet({
  open,
  value,
  onClose,
  onSave,
}: {
  open: boolean;
  value: string;
  onClose: () => void;
  onSave: (link: string) => void;
}) {
  return (
    <MobileBottomSheet open={open} onClose={onClose} title="Link">
      <div className="space-y-4 px-6 pb-6">
        <Field label="URL or email">
          <Input
            defaultValue={value}
            placeholder="Add a link"
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                onSave(event.currentTarget.value);
                onClose();
              }
            }}
            id="mobile-link"
          />
        </Field>
        <Button
          className="w-full"
          size="touch"
          onClick={() => {
            const input = document.getElementById(
              "mobile-link",
            ) as HTMLInputElement | null;
            onSave(input?.value ?? "");
            onClose();
          }}
        >
          Save
        </Button>
      </div>
    </MobileBottomSheet>
  );
}

export function MobileAltSheet({
  open,
  value,
  onClose,
  onSave,
}: {
  open: boolean;
  value: string;
  onClose: () => void;
  onSave: (alt: string) => void;
}) {
  return (
    <MobileBottomSheet open={open} onClose={onClose} title="Alt text">
      <div className="px-6 pb-6">
        <textarea
          className="min-h-24 w-full rounded-control border border-line p-3 text-base text-ink"
          defaultValue={value}
          placeholder="Describe the image for screen readers"
          id="mobile-alt"
        />
        <Button
          className="mt-4 w-full"
          size="touch"
          onClick={() => {
            const area = document.getElementById(
              "mobile-alt",
            ) as HTMLTextAreaElement | null;
            onSave(area?.value ?? "");
            onClose();
          }}
        >
          Save
        </Button>
      </div>
    </MobileBottomSheet>
  );
}

export function MobileDeleteSheet({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <MobileBottomSheet open={open} onClose={onClose} title="Delete this item?">
      <p className="px-6 text-sm leading-5 text-ink-3">
        It will be removed from the desktop and mobile layouts. Text and images
        are shared.
      </p>
      <div className="space-y-3 px-6 pb-8 pt-6">
        <Button
          variant="primary"
          size="touch"
          className="w-full"
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          Delete from both layouts
        </Button>
        <button
          type="button"
          className="flex h-11 w-full items-center justify-center text-base text-ink-3"
          onClick={onClose}
        >
          Cancel
        </button>
      </div>
    </MobileBottomSheet>
  );
}

export function MobileLayersSheet({
  open,
  onClose,
  children,
  onReset,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  onReset: () => void;
}) {
  return (
    <MobileBottomSheet open={open} onClose={onClose} title="Layers">
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      <div className="border-t border-line p-4">
        <Button variant="secondary" size="touch" className="w-full" onClick={onReset}>
          Reset to auto
        </Button>
      </div>
    </MobileBottomSheet>
  );
}
