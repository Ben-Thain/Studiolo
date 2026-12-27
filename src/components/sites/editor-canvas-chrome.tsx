"use client";

import { useState } from "react";
import { Menu } from "@/components/ui/menu";
import { Icon } from "@/components/ui/icons";
import type { EditorElement } from "@/editor/types";
import {
  actionPillPlacement,
  canvasBlockLabel,
} from "@/lib/editor/interactions";
import { cn } from "@/lib/utils";

const SNAP_BLUE = "#0A84FF";

export function BlockHoverChrome({
  label,
  visible,
}: {
  label: string;
  visible: boolean;
}) {
  if (!visible) return null;
  return (
    <span className="pointer-events-none absolute -top-6 left-0 z-20 whitespace-nowrap rounded-full border border-black/[0.08] bg-white/95 px-2 py-0.5 text-[11px] font-medium text-[#525252] shadow-[0_2px_8px_rgba(10,10,10,0.06)]">
      {label}
    </span>
  );
}

export function CanvasActionPill({
  element,
  blockTopPx,
  dragging,
  editing,
  onEdit,
  onReplace,
  onDuplicate,
  onAsk,
  onDelete,
}: {
  element: EditorElement;
  blockTopPx: number;
  dragging?: boolean;
  editing?: boolean;
  onEdit: () => void;
  onReplace?: () => void;
  onDuplicate: () => void;
  onAsk: () => void;
  onDelete: () => void;
}) {
  if (dragging || editing) return null;
  const placement = actionPillPlacement({ blockTopPx });
  const primary =
    element.type === "image"
      ? { label: "Replace", onClick: onReplace ?? onEdit }
      : element.type === "text"
        ? { label: "Edit", onClick: onEdit }
        : null;

  const btn =
    "inline-flex h-7 items-center rounded-full px-2.5 text-[12px] font-medium text-[#0A0A0A] transition-colors hover:bg-black/[0.05]";

  return (
    <div
      data-canvas-action-pill=""
      className={cn(
        "pointer-events-auto absolute left-1/2 z-30 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-black/[0.08] bg-white py-0.5 pl-0.5 pr-1 shadow-[0_4px_16px_rgba(10,10,10,0.08)]",
        placement === "above" ? "-top-10" : "-bottom-10",
      )}
      onPointerDown={(event) => event.stopPropagation()}
    >
      {primary ? (
        <button type="button" className={btn} onClick={primary.onClick}>
          {primary.label}
        </button>
      ) : null}
      <button type="button" className={btn} onClick={onDuplicate}>
        Duplicate
      </button>
      <button type="button" className={btn} onClick={onAsk}>
        Ask
      </button>
      <button
        type="button"
        className={cn(btn, "text-[#B91C1C] hover:bg-[#FEF2F2]")}
        onClick={onDelete}
      >
        Delete
      </button>
    </div>
  );
}

export function DragLandingFootprint({
  style,
  visible,
}: {
  style: React.CSSProperties;
  visible: boolean;
}) {
  if (!visible) return null;
  return (
    <div
      data-drag-footprint=""
      className="pointer-events-none absolute z-[5] rounded-[2px] border border-dashed transition-[top,left,width,height] duration-150 ease-out"
      style={{
        ...style,
        backgroundColor: "rgba(10, 132, 255, 0.08)",
        borderColor: "rgba(10, 132, 255, 0.45)",
        borderWidth: 1,
      }}
    />
  );
}

export function SectionGapInserter({
  onText,
  onImage,
  onSection,
}: {
  onText: () => void;
  onImage: () => void;
  onSection: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <div
      className="relative z-20 hidden h-0 min-[900px]:block"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-x-8 top-1/2 -translate-y-1/2 border-t transition-opacity duration-150",
          hovered ? "border-[rgba(10,132,255,0.35)] opacity-100" : "border-transparent opacity-0",
        )}
      />
      <Menu
        align="start"
        panelClassName="w-[200px]"
        trigger={
          <button
            type="button"
            aria-label="Insert block"
            className={cn(
              "absolute left-1/2 top-1/2 z-10 inline-flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-black/[0.08] bg-white text-[#525252] shadow-[0_2px_8px_rgba(10,10,10,0.06)] transition-opacity duration-150 hover:text-[#0A0A0A]",
              hovered
                ? "pointer-events-auto opacity-100"
                : "pointer-events-none opacity-0",
            )}
          >
            <Icon name="plus" size={14} />
          </button>
        }
        items={[
          {
            id: "text",
            label: "Text box",
            icon: <Icon name="document" size={16} />,
            onSelect: onText,
          },
          {
            id: "image",
            label: "Image",
            icon: <Icon name="image" size={16} />,
            onSelect: onImage,
          },
          {
            id: "section",
            label: "Section",
            icon: <Icon name="layers" size={16} />,
            onSelect: onSection,
          },
        ]}
      />
    </div>
  );
}

export function blockHoverLabel(element: EditorElement): string {
  return canvasBlockLabel(element);
}

export { SNAP_BLUE };