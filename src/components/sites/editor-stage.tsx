"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { mobileFontSize } from "@/editor/fonts";
import {
  elementSnapTargets,
  sectionSnapTargets,
  snapPxBox,
  commitBox,
  commitMoveBox,
  roundPxBox,
  type DragGuide,
  type PxBox,
} from "@/editor/drag";
import { orderedSectionsForPage } from "@/editor/section-order";
import { GRID_COLUMNS, ROW_UNIT_PX } from "@/editor/grid";
import { gridPlacement, GRID_TEMPLATE } from "@/editor/renderGrid";
import { resizeBoxPx, type ResizeHandleName } from "@/editor/resize";
import { autofitRows } from "@/editor/textFit";
import type { GridBox, SizeStep } from "@/editor/types";
import { DESIGN_WIDTH, STAGE_PADDING_X } from "@/lib/editor/stage-coords";
import { mentionLabelForElement } from "@/lib/ask/mention-label";
import { ensureFontFace } from "@/lib/editor/load-font";
import { lineHeightForSizeStep } from "@/lib/editor/typography";
import type { EditorDoc, EditorElement } from "@/editor/types";
import {
  shouldFocusCanvasItemOnPointerDown,
  shouldPreventCanvasFocusSteal,
} from "@/lib/editor/ask-selection";
import {
  blockHoverLabel,
  CanvasActionPill,
  DragLandingFootprint,
  SectionGapInserter,
  SNAP_BLUE,
} from "@/components/sites/editor-canvas-chrome";
import {
  imageFileFromDataTransfer,
  isCanvasBackgroundTarget,
  isImageDragEvent,
  shouldSelectBlockOnTouchEnd,
  touchSelectionSample,
  type TouchSelectionSample,
} from "@/lib/editor/interactions";
import { cn } from "@/lib/utils";

const MOBILE_WIDTH = 393;

function sectionContentTop(section: HTMLElement): number {
  const pad = Number.parseFloat(getComputedStyle(section).paddingTop) || 0;
  return section.offsetTop + pad;
}

/** The section box under the pointer. Later sections win when boxes overlap.
 *  The dragged element is ignored, so a box drawn over the Header still hits it. */
function sectionAtPoint(
  frame: HTMLElement,
  x: number,
  y: number,
): HTMLElement | null {
  let found: HTMLElement | null = null;
  frame
    .querySelectorAll<HTMLElement>("[data-section-id]")
    .forEach((section) => {
      const rect = section.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      if (
        x >= rect.left &&
        x <= rect.right &&
        y >= rect.top &&
        y <= rect.bottom
      ) {
        found = section;
      }
    });
  return found;
}

/** Section that contains the drawn top edge. Stays on the origin when that
 *  top is still inside it, or when converting would clamp the box away. */
function resolveDrop(
  frame: HTMLElement,
  originId: string,
  px: PxBox,
): { sectionId: string; commitPx: PxBox } {
  const originEl = frame.querySelector<HTMLElement>(
    `[data-section-id="${originId}"]`,
  );
  if (!originEl) return { sectionId: originId, commitPx: px };
  const drawnTop = sectionContentTop(originEl) + px.y;
  const originWide = originEl.dataset.siteWide === "true";
  let host: HTMLElement = originEl;
  frame
    .querySelectorAll<HTMLElement>("[data-section-id]")
    .forEach((section) => {
      if ((section.dataset.siteWide === "true") !== originWide) return;
      const top = section.offsetTop;
      const bottom = top + section.offsetHeight;
      if (drawnTop >= top && drawnTop < bottom) host = section;
    });
  const sectionId = host.dataset.sectionId ?? originId;
  if (sectionId === originId) return { sectionId, commitPx: px };
  const commitY =
    px.y + (sectionContentTop(originEl) - sectionContentTop(host));
  if (commitY < 0) return { sectionId: originId, commitPx: px };
  return { sectionId, commitPx: { ...px, y: commitY } };
}

function elementsIn(doc: EditorDoc, sectionId: string): EditorElement[] {
  return doc.elements
    .filter((element) => element.sectionId === sectionId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

function assetUrl(
  doc: EditorDoc,
  assetId: string | null | undefined,
): string | undefined {
  if (!assetId || !doc.assets?.[assetId]) return undefined;
  return doc.assets[assetId].readUrl;
}

type LayoutName = "desktop" | "mobile";

type DragMode = {
  kind: "move" | "resize";
  handle?: ResizeHandleName;
  elementId: string;
  sectionId: string;
  startBox: GridBox;
  startPx: PxBox;
  startX: number;
  startY: number;
  pointerId: number;
  aspect: number | null;
};

export function EditorStage({
  doc,
  pageId,
  layout,
  navTitles,
  label,
  selectedId,
  editingId,
  focusedId,
  onSelect,
  onFocus,
  onEdit,
  onCommitText,
  onMove,
  onResize,
  onMoveToSection,
  onAutofit,
  onReplace,
  shiftMentionMode,
  mentionHoverId,
  composerMentionHoverId,
  onMentionHover,
  onShiftMentionPick,
  onDragActiveChange,
  showCompareOriginalPill,
  onDuplicate,
  onDelete,
  onAskElement,
  onDropImageFile,
  onInsertAtSection,
  enableDesktopChrome = false,
  scrollContainerRef,
}: {
  doc: EditorDoc;
  pageId: string;
  layout: LayoutName;
  navTitles: string[];
  label: string;
  selectedId: string | null;
  editingId: string | null;
  focusedId: string | null;
  onSelect: (id: string | null) => void;
  onFocus: (id: string | null) => void;
  onEdit: (id: string | null) => void;
  onCommitText: (elementId: string, text: string) => void;
  onMove: (elementId: string, col: number, row: number) => void;
  onResize: (elementId: string, box: GridBox) => void;
  onAutofit?: (elementId: string, rows: number) => void;
  onMoveToSection?: (
    elementId: string,
    sectionId: string,
    col: number,
    row: number,
  ) => void;
  onReplace?: () => void;
  shiftMentionMode?: boolean;
  mentionHoverId?: string | null;
  composerMentionHoverId?: string | null;
  onMentionHover?: (id: string | null) => void;
  onShiftMentionPick?: (elementId: string) => void;
  onDragActiveChange?: (active: boolean) => void;
  showCompareOriginalPill?: boolean;
  onDuplicate?: (elementId: string) => void;
  onDelete?: (elementId: string) => void;
  onAskElement?: (elementId: string) => void;
  onDropImageFile?: (
    file: File,
    target:
      | { kind: "replace"; elementId: string }
      | { kind: "insert"; sectionId: string; col: number; row: number },
  ) => void;
  onInsertAtSection?: (
    sectionId: string,
    kind: "text" | "image" | "section",
  ) => void;
  enableDesktopChrome?: boolean;
  scrollContainerRef?: RefObject<HTMLElement | null>;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.75);
  const [drag, setDrag] = useState<DragMode | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [fileDropTargetId, setFileDropTargetId] = useState<string | null>(null);
  const [canvasFileDrag, setCanvasFileDrag] = useState(false);
  const [dragFootprint, setDragFootprint] = useState<{
    sectionId: string;
    px: PxBox;
  } | null>(null);
  const dragRef = useRef<DragMode | null>(null);
  const liveRef = useRef<GridBox | null>(null);
  const chipRef = useRef<HTMLDivElement>(null);
  const scheduleSnapRef = useRef<
    (
      mode: DragMode,
      dx: number,
      dy: number,
      alt: boolean,
      shift: boolean,
      clientX: number,
      clientY: number,
    ) => void
  >(() => {});
  const moveChipRef = useRef<HTMLDivElement>(null);
  const guidesHostRef = useRef<HTMLDivElement>(null);
  const guideRefs = useRef<Array<HTMLDivElement | null>>([]);
  const raf = useRef<number | null>(null);
  const dragMovedRef = useRef(false);
  const designWidth = layout === "mobile" ? MOBILE_WIDTH : DESIGN_WIDTH;

  useEffect(() => {
    onDragActiveChange?.(drag !== null);
  }, [drag, onDragActiveChange]);

  useLayoutEffect(() => {
    const node = viewportRef.current;
    if (!node || layout !== "desktop") {
      setScale(1);
      return;
    }
    const measure = () => {
      const w = node.clientWidth;
      if (w < 8) return false;
      setScale(Math.min(1, w / DESIGN_WIDTH));
      return true;
    };
    const schedule = () => {
      requestAnimationFrame(() => {
        if (!measure()) {
          requestAnimationFrame(() => {
            measure();
          });
        }
      });
    };
    schedule();
    const ro = new ResizeObserver(schedule);
    ro.observe(node);
    const parent = node.parentElement;
    if (parent && parent !== node) ro.observe(parent);
    return () => ro.disconnect();
  }, [layout]);

  const unitX = (designWidth - STAGE_PADDING_X * 2) / GRID_COLUMNS;
  const livePx = useRef<PxBox | null>(null);
  const dropSection = useRef<string | null>(null);
  const lastPointerRef = useRef({ x: 0, y: 0 });
  const lastModifiersRef = useRef({ alt: false, shift: false });

  useLayoutEffect(() => {
    if (!onAutofit || dragRef.current) return;
    const root = frameRef.current;
    if (!root) return;
    for (const element of doc.elements) {
      if (element.type !== "text") continue;
      const box = doc.layouts.find(
        (item) => item.elementId === element.id && item.breakpoint === layout,
      );
      if (!box || box.hidden) continue;
      const node = root.querySelector<HTMLElement>(
        `[data-element-id="${element.id}"] p, [data-element-id="${element.id}"] textarea`,
      );
      if (!node) continue;
      const needed = autofitRows(box.rows, node.scrollHeight);
      if (needed > box.rows) onAutofit(element.id, needed);
    }
  }, [doc, layout, onAutofit]);

  const finishDrag = useCallback(() => {
    if (raf.current !== null) {
      cancelAnimationFrame(raf.current);
      raf.current = null;
    }
    const mode = dragRef.current;
    if (mode && !livePx.current) {
      scheduleSnapRef.current(
        mode,
        lastPointerRef.current.x - mode.startX,
        lastPointerRef.current.y - mode.startY,
        lastModifiersRef.current.alt,
        lastModifiersRef.current.shift,
        lastPointerRef.current.x,
        lastPointerRef.current.y,
      );
    }
    const px = livePx.current;
    if (!mode) return;
    const moved =
      dragMovedRef.current ||
      (px !== null &&
        (Math.abs(px.x - mode.startPx.x) > 0.5 ||
          Math.abs(px.y - mode.startPx.y) > 0.5));
    dragMovedRef.current = false;
    const node = frameRef.current?.querySelector<HTMLElement>(
      `[data-element-id="${mode.elementId}"]`,
    );
    if (node) {
      node.style.transform = "";
      node.style.width = "";
      node.style.height = "";
      if (node.dataset.zRestore !== undefined) {
        node.style.zIndex = node.dataset.zRestore;
        delete node.dataset.zRestore;
      }
    }
    frameRef.current
      ?.querySelectorAll<HTMLElement>("[data-section]")
      .forEach((section) => {
        section.style.paddingBottom = "";
        section.style.marginBottom = "";
        section.style.outline = "";
        delete section.dataset.rowCount;
        delete section.dataset.dropTarget;
      });
    dragRef.current = null;
    liveRef.current = null;
    livePx.current = null;
    setDrag(null);
    setDragFootprint(null);
    if (!px || !moved) {
      dropSection.current = null;
      return;
    }
    dropSection.current = null;
    let commitPx = px;
    let target: string | null = null;
    const frame = frameRef.current;
    if (mode.kind === "move" && mode.sectionId && frame) {
      const resolved = resolveDrop(frame, mode.sectionId, px);
      const landedY = (row: number) => (row - 1) * ROW_UNIT_PX;
      const preview = commitBox(resolved.commitPx, unitX, ROW_UNIT_PX);
      const clampJump = Math.abs(landedY(preview.row) - resolved.commitPx.y);
      if (resolved.sectionId !== mode.sectionId && clampJump <= 4) {
        target = resolved.sectionId;
        commitPx = resolved.commitPx;
      }
    }
    const commit =
      mode.kind === "move"
        ? commitMoveBox(commitPx, unitX, ROW_UNIT_PX)
        : commitBox(commitPx, unitX, ROW_UNIT_PX);
    const maxCol = GRID_COLUMNS - commit.span + 1;
    let box: GridBox = {
      ...commit,
      col: Math.min(maxCol, Math.max(1, commit.col)),
    };
    if (mode.kind === "move" && !target) {
      // Cancel only when the pointer is over a site-wide section (the Header)
      // or outside every section. A small overshoot into this section's top
      // padding still lands on row 1.
      const pointer = lastPointerRef.current;
      const under =
        frame instanceof HTMLElement
          ? sectionAtPoint(frame, pointer.x, pointer.y)
          : null;
      const overForeignSiteWide =
        under?.dataset.siteWide === "true" &&
        under.dataset.sectionId !== mode.sectionId;
      if (!under || overForeignSiteWide) return;
      const shiftY = commitPx.y - mode.startPx.y;
      const rowDelta = Math.round(shiftY / ROW_UNIT_PX);
      box = {
        ...box,
        row: Math.max(1, mode.startBox.row + rowDelta),
      };
    }
    if (
      mode.kind === "move" &&
      target &&
      target !== mode.sectionId &&
      onMoveToSection
    ) {
      onMoveToSection(mode.elementId, target, box.col, box.row);
      return;
    }
    if (mode.kind === "move") onMove(mode.elementId, box.col, box.row);
    else onResize(mode.elementId, box);
  }, [onMove, onMoveToSection, onResize, unitX]);

  const scheduleSnap = useCallback(
    (
      mode: DragMode,
      dx: number,
      dy: number,
      alt: boolean,
      shift: boolean,
      clientX: number,
      clientY: number,
    ) => {
      lastPointerRef.current = { x: clientX, y: clientY };
      lastModifiersRef.current = { alt, shift };
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) dragMovedRef.current = true;
      const designDx = dx / scale;
      const designDy = dy / scale;
      const threshold = 6 / scale;
      let px: PxBox =
        mode.kind === "resize"
          ? resizeBoxPx(mode.startPx, designDx, designDy, mode.handle ?? "se", {
              lockAspect: mode.aspect !== null ? !shift : shift,
              aspect:
                mode.aspect ??
                (mode.startPx.h > 0
                  ? mode.startPx.w / mode.startPx.h
                  : undefined),
              minW: unitX * 2,
              minH: ROW_UNIT_PX * 2,
              maxRight: designWidth - STAGE_PADDING_X * 2,
            })
          : {
              x: mode.startPx.x + designDx,
              y: mode.startPx.y + designDy,
              w: mode.startPx.w,
              h: mode.startPx.h,
            };
      const frameNow = frameRef.current;
      let targetSectionId = mode.sectionId ?? "";
      if (
        mode.kind === "move" &&
        mode.sectionId &&
        frameNow instanceof HTMLElement
      ) {
        targetSectionId = resolveDrop(frameNow, mode.sectionId, px).sectionId;
      }
      const sectionEl = frameNow?.querySelector<HTMLElement>(
        `[data-section-id="${targetSectionId}"]`,
      );
      let sectionDelta = 0;
      if (
        mode.kind === "move" &&
        targetSectionId !== mode.sectionId &&
        sectionEl instanceof HTMLElement
      ) {
        const originEl = frameNow?.querySelector<HTMLElement>(
          `[data-section-id="${mode.sectionId}"]`,
        );
        if (originEl instanceof HTMLElement) {
          sectionDelta =
            sectionContentTop(originEl) - sectionContentTop(sectionEl);
        }
      }
      const snapPx =
        sectionDelta !== 0 ? { ...px, y: px.y + sectionDelta } : px;
      const contentWidth = Math.max(
        1,
        (sectionEl?.clientWidth ?? designWidth) - STAGE_PADDING_X * 2,
      );
      const base = sectionSnapTargets(contentWidth);
      const peersX: ReturnType<typeof elementSnapTargets>["x"] = [];
      const peersY: ReturnType<typeof elementSnapTargets>["y"] = [];
      for (const item of doc.layouts) {
        if (
          item.elementId === mode.elementId ||
          item.breakpoint !== layout ||
          item.hidden
        ) {
          continue;
        }
        const owner = doc.elements.find(
          (element) => element.id === item.elementId,
        );
        if (owner?.sectionId !== targetSectionId) continue;
        const targets = elementSnapTargets({
          x: (item.col - 1) * unitX,
          y: (item.row - 1) * ROW_UNIT_PX,
          w: item.span * unitX,
          h: item.rows * ROW_UNIT_PX,
        });
        peersX.push(...targets.x);
        peersY.push(...targets.y);
      }
      const contentHeight = sectionEl
        ? Math.max(0, sectionEl.clientHeight - STAGE_PADDING_X * 2)
        : 0;
      const snapTargets = {
        x: [...base.x, ...peersX],
        y: [
          { position: 0, label: "Edge" as const },
          { position: contentHeight, label: "Edge" as const },
          { position: contentHeight / 2, label: "Centre" as const },
          ...peersY,
        ],
      };
      const snapped =
        mode.kind === "move"
          ? snapPxBox(snapPx, snapTargets, threshold, alt)
          : mode.kind === "resize"
            ? snapPxBox(px, snapTargets, threshold, alt)
            : { box: px, guides: [] as DragGuide[] };
      px =
        mode.kind === "resize"
          ? snapped.box
          : sectionDelta !== 0
            ? {
                ...snapped.box,
                y: snapped.box.y - sectionDelta,
              }
            : snapped.box;
      px = roundPxBox(px, unitX, ROW_UNIT_PX);
      if (
        mode.kind === "move" &&
        px.y < 0 &&
        mode.sectionId &&
        frameNow instanceof HTMLElement
      ) {
        const under = sectionAtPoint(frameNow, clientX, clientY);
        if (
          under?.dataset.sectionId === mode.sectionId &&
          under.dataset.siteWide !== "true"
        ) {
          px = { ...px, y: 0 };
        }
      }
      livePx.current = px;
      const footprintSection =
        targetSectionId || mode.sectionId || "";
      if (mode.kind === "move" || mode.kind === "resize") {
        setDragFootprint({ sectionId: footprintSection, px });
      }
      const frame = frameRef.current;
      let moveToId: string | null = null;
      if (frame && mode.kind === "move" && mode.sectionId) {
        const resolved = resolveDrop(frame, mode.sectionId, px);
        moveToId =
          resolved.sectionId !== mode.sectionId ? resolved.sectionId : null;
        dropSection.current = moveToId;
      } else if (mode.kind !== "move") {
        dropSection.current = null;
      }
      if (raf.current) cancelAnimationFrame(raf.current);
      raf.current = requestAnimationFrame(() => {
        if (dragRef.current !== mode) return;
        const frame = frameRef.current;
        const node = frame?.querySelector<HTMLElement>(
          `[data-element-id="${mode.elementId}"]`,
        );
        if (node) {
          const shiftX = px.x - mode.startPx.x;
          const shiftY = px.y - mode.startPx.y;
          node.style.transform = `translate(${shiftX}px, ${shiftY}px)`;
          if (node.dataset.zRestore === undefined) {
            node.dataset.zRestore = node.style.zIndex;
          }
          node.style.zIndex = "10000";
          if (mode.kind === "resize") {
            node.style.width = `${px.w}px`;
            node.style.height = `${px.h}px`;
          }
          if (mode.kind === "move") {
            const section =
              targetSectionId !== mode.sectionId &&
              sectionEl instanceof HTMLElement
                ? sectionEl
                : node.closest("[data-section]");
            if (section instanceof HTMLElement) {
              if (!section.dataset.rowCount) {
                const match = /repeat\((\d+)/.exec(
                  section.style.gridTemplateRows,
                );
                section.dataset.rowCount = match?.[1] ?? "8";
              }
              const rows = Number(section.dataset.rowCount);
              const extra = Math.max(0, px.y + px.h - rows * ROW_UNIT_PX);
              section.style.paddingBottom = extra > 0 ? `${16 + extra}px` : "";
              section.style.marginBottom = extra > 0 ? `-${extra}px` : "";
            }
          }
        }
        const host = guidesHostRef.current;
        if (node && !chipRef.current) {
          raf.current = requestAnimationFrame(() =>
            scheduleSnapRef.current(mode, dx, dy, alt, shift, clientX, clientY),
          );
        }
        if (host && chipRef.current && node) {
          const guides = snapped.guides.slice(0, 4);
          host.hidden = guides.length === 0;
          const guideSection =
            targetSectionId !== mode.sectionId &&
            sectionEl instanceof HTMLElement
              ? sectionEl
              : node.closest("[data-section]");
          const pad = guideSection
            ? Number.parseFloat(getComputedStyle(guideSection).paddingTop) || 0
            : 0;
          const sectionTop =
            guideSection instanceof HTMLElement
              ? guideSection.offsetTop + pad
              : 0;
          guideRefs.current.forEach((line, index) => {
            if (!line) return;
            const guide = guides[index];
            line.hidden = !guide;
            line.dataset.visible = guide ? "true" : "false";
            if (!guide) {
              delete line.dataset.guideAxis;
              delete line.dataset.guideLabel;
              return;
            }
            line.dataset.guideAxis = guide.axis;
            line.dataset.guideLabel = guide.label;
            const thickness = `${1 / scale}px`;
            if (guide.axis === "y") {
              line.style.left = `${STAGE_PADDING_X}px`;
              line.style.top = `${sectionTop + guide.position}px`;
              line.style.width = `calc(100% - ${STAGE_PADDING_X * 2}px)`;
              line.style.height = thickness;
            } else {
              line.style.top = `${sectionTop}px`;
              line.style.left = `${STAGE_PADDING_X + guide.position}px`;
              line.style.width = thickness;
              line.style.height =
                guideSection instanceof HTMLElement
                  ? `${guideSection.clientHeight - pad * 2}px`
                  : "100%";
            }
          });
          const label = guides[0]?.label ?? "";
          chipRef.current.hidden = mode.kind === "move" ? !label : false;
          chipRef.current.textContent =
            mode.kind === "resize"
              ? `${Math.round(px.w)} × ${Math.round(px.h)}`
              : label;
          const rect = node.getBoundingClientRect();
          const frameRect = frame!.getBoundingClientRect();
          chipRef.current.style.left = `${(rect.left - frameRect.left) / scale}px`;
          chipRef.current.style.top = `${(rect.top - frameRect.top) / scale - 28}px`;
        }
        const sections =
          frame?.querySelectorAll<HTMLElement>("[data-section-id]") ?? [];
        sections.forEach((section) => {
          const id = section.dataset.sectionId ?? "";
          const allowed = moveToId !== null && id === moveToId;
          section.dataset.dropTarget = allowed ? "true" : "false";
          section.style.outline = allowed
            ? `1px solid ${SNAP_BLUE}`
            : "";
        });
        if (mode.kind === "move") dropSection.current = moveToId;
        if (moveChipRef.current) {
          const target = moveToId
            ? frame?.querySelector<HTMLElement>(
                `[data-section-id="${moveToId}"]`,
              )
            : null;
          moveChipRef.current.hidden = !target;
          if (target) {
            moveChipRef.current.textContent = `Move to ${target.dataset.section ?? "section"}`;
            const rect = target.getBoundingClientRect();
            const frameRect = frame!.getBoundingClientRect();
            moveChipRef.current.style.left = `${(rect.left - frameRect.left) / scale + 12}px`;
            moveChipRef.current.style.top = `${(rect.top - frameRect.top) / scale + 12}px`;
          }
        }
      });
    },
    [designWidth, doc.elements, doc.layouts, layout, scale, unitX],
  );
  useEffect(() => {
    scheduleSnapRef.current = scheduleSnap;
  }, [scheduleSnap]);

  const beginDrag = useCallback(
    (
      mode: Omit<DragMode, "startX" | "startY" | "pointerId">,
      event: ReactPointerEvent,
      origin?: { x: number; y: number },
    ) => {
      const full: DragMode = {
        ...mode,
        startX: origin?.x ?? event.clientX,
        startY: origin?.y ?? event.clientY,
        pointerId: event.pointerId,
      };
      dragMovedRef.current = false;
      dragRef.current = full;
      setDrag(full);
      scheduleSnap(
        full,
        event.clientX - full.startX,
        event.clientY - full.startY,
        event.altKey,
        event.shiftKey,
        event.clientX,
        event.clientY,
      );
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== full.pointerId) return;
        scheduleSnap(
          full,
          ev.clientX - full.startX,
          ev.clientY - full.startY,
          ev.altKey,
          ev.shiftKey,
          ev.clientX,
          ev.clientY,
        );
      };
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
        window.removeEventListener("mouseup", up);
        finishDrag();
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
      window.addEventListener("mouseup", up);
    },
    [finishDrag, scheduleSnap],
  );

  return (
    <div ref={viewportRef} className="flex w-full justify-center">
      <div
        className="studio-stage-shell relative"
        style={{
          width: designWidth * (layout === "desktop" ? scale : 1),
        }}
      >
        <div
          ref={frameRef}
          role="region"
          aria-label={label}
          data-preview={layout}
          data-stage-scale={scale}
          data-editor-canvas=""
          tabIndex={-1}
          className={cn(
            "studio-stage-frame relative rounded-[16px] bg-[#FFFFFF]",
            layout === "mobile" ? "w-[393px]" : "origin-top-left",
          )}
          style={
            layout === "desktop"
              ? {
                  width: DESIGN_WIDTH,
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                }
              : undefined
          }
          onPointerDown={(event) => {
            if (layout === "mobile" && event.pointerType === "touch") return;
            if (isCanvasBackgroundTarget(event.target, event.currentTarget)) {
              onSelect(null);
              onFocus(null);
            }
          }}
          onPointerUp={(event) => {
            if (layout !== "mobile" || event.pointerType !== "touch") return;
            if (isCanvasBackgroundTarget(event.target, event.currentTarget)) {
              onSelect(null);
              onFocus(null);
            }
          }}
          onDragEnter={(event) => {
            if (!onDropImageFile || !isImageDragEvent(event)) return;
            event.preventDefault();
            setCanvasFileDrag(true);
          }}
          onDragLeave={(event) => {
            if (event.currentTarget.contains(event.relatedTarget as Node)) return;
            setCanvasFileDrag(false);
            setFileDropTargetId(null);
          }}
          onDragOver={(event) => {
            if (!onDropImageFile || !isImageDragEvent(event)) return;
            event.preventDefault();
            const frame = frameRef.current;
            if (!frame) return;
            let imageTarget: string | null = null;
            frame
              .querySelectorAll<HTMLElement>('[data-element-type="image"]')
              .forEach((node) => {
                const rect = node.getBoundingClientRect();
                if (
                  event.clientX >= rect.left &&
                  event.clientX <= rect.right &&
                  event.clientY >= rect.top &&
                  event.clientY <= rect.bottom
                ) {
                  imageTarget = node.dataset.elementId ?? null;
                }
              });
            setFileDropTargetId(imageTarget);
          }}
          onDrop={(event) => {
            if (!onDropImageFile || !isImageDragEvent(event)) return;
            event.preventDefault();
            setCanvasFileDrag(false);
            const file = imageFileFromDataTransfer(event.dataTransfer);
            if (!file) return;
            const frame = frameRef.current;
            if (!frame) return;
            let imageId: string | null = fileDropTargetId;
            frame
              .querySelectorAll<HTMLElement>('[data-element-type="image"]')
              .forEach((node) => {
                const rect = node.getBoundingClientRect();
                if (
                  event.clientX >= rect.left &&
                  event.clientX <= rect.right &&
                  event.clientY >= rect.top &&
                  event.clientY <= rect.bottom
                ) {
                  imageId = node.dataset.elementId ?? null;
                }
              });
            if (imageId) {
              onDropImageFile(file, { kind: "replace", elementId: imageId });
              setFileDropTargetId(null);
              return;
            }
            const section = sectionAtPoint(
              frame,
              event.clientX,
              event.clientY,
            );
            if (!section?.dataset.sectionId) return;
            const pad =
              Number.parseFloat(getComputedStyle(section).paddingTop) || 0;
            const rect = section.getBoundingClientRect();
            const stageScale = layout === "desktop" ? scale : 1;
            const localX =
              (event.clientX - rect.left) / stageScale - STAGE_PADDING_X;
            const localY =
              (event.clientY - rect.top) / stageScale - pad;
            const col = Math.min(
              GRID_COLUMNS,
              Math.max(1, Math.round(localX / unitX) + 1),
            );
            const row = Math.max(1, Math.round(localY / ROW_UNIT_PX) + 1);
            onDropImageFile(file, {
              kind: "insert",
              sectionId: section.dataset.sectionId,
              col,
              row,
            });
            setFileDropTargetId(null);
          }}
        >
          {showCompareOriginalPill ? (
            <div
              className="pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-full border border-black/[0.08] bg-white/95 px-3 py-1 text-[11px] font-medium uppercase tracking-wide text-[#525252] shadow-[0_2px_8px_rgba(0,0,0,0.06)]"
              aria-hidden
            >
              Original
            </div>
          ) : null}
          {orderedSectionsForPage(doc, pageId).flatMap((section, index, sections) => {
            const gapChrome =
              enableDesktopChrome && index > 0 && onInsertAtSection ? (
                <SectionGapInserter
                  key={`gap-${section.id}`}
                  onText={() => onInsertAtSection(section.id, "text")}
                  onImage={() => onInsertAtSection(section.id, "image")}
                  onSection={() =>
                    onInsertAtSection(sections[index - 1]!.id, "section")
                  }
                />
              ) : null;
            const footprintVisible =
              dragFootprint?.sectionId === section.id && drag !== null;
            const footprintStyle = footprintVisible
              ? {
                  left: STAGE_PADDING_X + dragFootprint!.px.x,
                  top: dragFootprint!.px.y,
                  width: dragFootprint!.px.w,
                  height: dragFootprint!.px.h,
                }
              : undefined;
            return [
              gapChrome,
              <div
                key={section.id}
                data-section={section.name}
                data-section-id={section.id}
                data-site-wide={section.pageId === null ? "true" : "false"}
                className={cn(
                  "relative grid px-8 py-4",
                  layout === "mobile" &&
                    index < sections.length - 1 &&
                    "mb-6",
                  canvasFileDrag && "outline outline-1 outline-[rgba(10,132,255,0.25)]",
                )}
                onPointerUp={(event) => {
                  if (layout !== "mobile" || event.pointerType !== "touch") {
                    return;
                  }
                  if (isCanvasBackgroundTarget(event.target, event.currentTarget)) {
                    onSelect(null);
                    onFocus(null);
                  }
                }}
                style={{
                  gridTemplateColumns: GRID_TEMPLATE,
                  gridTemplateRows: `repeat(${Math.max(
                    8,
                    ...elementsIn(doc, section.id).map((element) => {
                      const item = doc.layouts.find(
                        (layoutItem) =>
                          layoutItem.elementId === element.id &&
                          layoutItem.breakpoint === layout,
                      );
                      return item && !item.hidden
                        ? item.row + item.rows - 1
                        : 0;
                    }),
                  )}, ${ROW_UNIT_PX}px)`,
                }}
              >
                {footprintStyle ? (
                  <DragLandingFootprint
                    visible={Boolean(footprintVisible)}
                    style={footprintStyle}
                  />
                ) : null}
              {elementsIn(doc, section.id).map((element) => {
                const box = doc.layouts.find(
                  (item) =>
                    item.elementId === element.id && item.breakpoint === layout,
                );
                if (!box || box.hidden) return null;
                return (
                  <CanvasItem
                    key={element.id}
                    scale={layout === "desktop" ? scale : 1}
                    doc={doc}
                    element={element}
                    style={gridPlacement(box)}
                    selected={element.id === selectedId}
                    focused={element.id === focusedId}
                    editing={element.id === editingId}
                    hovered={
                      enableDesktopChrome &&
                      hoveredId === element.id &&
                      element.id !== selectedId &&
                      !drag
                    }
                    layout={layout}
                    unitX={unitX}
                    navTitles={navTitles}
                    desktopChrome={enableDesktopChrome}
                    onDuplicate={
                      onDuplicate ? () => onDuplicate(element.id) : undefined
                    }
                    onDelete={
                      onDelete ? () => onDelete(element.id) : undefined
                    }
                    onAsk={
                      onAskElement ? () => onAskElement(element.id) : undefined
                    }
                    fileDropHighlight={fileDropTargetId === element.id}
                    onSelect={() => {
                      onSelect(element.id);
                      if (
                        shouldFocusCanvasItemOnPointerDown(
                          typeof document !== "undefined"
                            ? document.activeElement
                            : null,
                        )
                      ) {
                        onFocus(element.id);
                      }
                    }}
                    onEdit={() => onEdit(element.id)}
                    onCommitText={(text) => onCommitText(element.id, text)}
                    onReplace={onReplace}
                    onStartMove={(startBox, event, origin) =>
                      beginDrag(
                        {
                          kind: "move",
                          elementId: element.id,
                          sectionId: section.id,
                          startBox,
                          startPx: {
                            x: (startBox.col - 1) * unitX,
                            y: (startBox.row - 1) * ROW_UNIT_PX,
                            w: startBox.span * unitX,
                            h: startBox.rows * ROW_UNIT_PX,
                          },
                          aspect:
                            element.type === "image" && startBox.rows > 0
                              ? (startBox.span * unitX) /
                                (startBox.rows * ROW_UNIT_PX)
                              : null,
                        },
                        event,
                        origin,
                      )
                    }
                    onGestureEnd={finishDrag}
                    onStartResize={(startBox, event, handle) =>
                      beginDrag(
                        {
                          kind: "resize",
                          handle,
                          elementId: element.id,
                          sectionId: section.id,
                          startBox,
                          startPx: {
                            x: (startBox.col - 1) * unitX,
                            y: (startBox.row - 1) * ROW_UNIT_PX,
                            w: startBox.span * unitX,
                            h: startBox.rows * ROW_UNIT_PX,
                          },
                          aspect:
                            element.type === "image"
                              ? (startBox.span * unitX) /
                                (startBox.rows * ROW_UNIT_PX)
                              : null,
                        },
                        event,
                      )
                    }
                    box={box}
                    shiftMentionMode={shiftMentionMode}
                    mentionHovered={
                      shiftMentionMode && mentionHoverId === element.id
                    }
                    composerMentionHovered={
                      composerMentionHoverId === element.id
                    }
                    dragging={drag?.elementId === element.id}
                    onMentionHover={onMentionHover}
                    onShiftMentionPick={onShiftMentionPick}
                    onHoverChange={(active) =>
                      setHoveredId(active ? element.id : null)
                    }
                    scrollContainerRef={scrollContainerRef}
                  />
                );
              })}
              </div>,
            ];
          })}
          {drag ? (
            <>
              <div
                ref={guidesHostRef}
                data-drag-guides=""
                hidden
                className="pointer-events-none absolute inset-0 z-10"
              >
                {[0, 1, 2, 3].map((index) => (
                  <div
                    key={index}
                    ref={(node) => {
                      guideRefs.current[index] = node;
                    }}
                    hidden
                    className="absolute opacity-0 transition-opacity duration-150 data-[visible=true]:opacity-100"
                    style={{ backgroundColor: SNAP_BLUE }}
                  />
                ))}
              </div>
              <div
                ref={chipRef}
                data-drag-readout=""
                className="pointer-events-none absolute z-20 rounded-full border border-black/[0.08] bg-white/95 px-2 py-0.5 text-[11px] font-medium text-[#525252] shadow-[0_2px_8px_rgba(10,10,10,0.06)]"
              />
              <div
                ref={moveChipRef}
                data-move-chip=""
                hidden
                className="pointer-events-none absolute z-20 rounded-full border border-black/[0.08] bg-white/95 px-2 py-0.5 text-[11px] font-medium text-[#525252] shadow-[0_2px_8px_rgba(10,10,10,0.06)]"
              />
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function ResizeHandle({
  corner,
  scale,
  boxW,
  boxH,
  onPointerDown,
}: {
  corner: ResizeHandleName;
  scale: number;
  boxW: number;
  boxH: number;
  onPointerDown: (event: ReactPointerEvent) => void;
}) {
  const hitOut = 12 / scale;
  const hitIn = 4 / scale;
  const hit = hitOut + hitIn;
  const visible = 8 / scale;
  if ((corner === "n" || corner === "s") && boxH * scale < 32) return null;
  if ((corner === "e" || corner === "w") && boxW * scale < 32) return null;
  const cursor =
    corner === "n" || corner === "s"
      ? "ns-resize"
      : corner === "e" || corner === "w"
        ? "ew-resize"
        : corner === "nw" || corner === "se"
          ? "nwse-resize"
          : "nesw-resize";
  const edge =
    corner === "nw"
      ? { left: -hitOut, top: -hitOut }
      : corner === "ne"
        ? { right: -hitOut, top: -hitOut }
        : corner === "sw"
          ? { left: -hitOut, bottom: -hitOut }
          : corner === "se"
            ? { right: -hitOut, bottom: -hitOut }
            : corner === "n"
              ? { left: `calc(50% - ${hit / 2}px)`, top: -hitOut }
              : corner === "s"
                ? { left: `calc(50% - ${hit / 2}px)`, bottom: -hitOut }
                : corner === "w"
                  ? { left: -hitOut, top: `calc(50% - ${hit / 2}px)` }
                  : { right: -hitOut, top: `calc(50% - ${hit / 2}px)` };
  return (
    <span
      data-resize-handle=""
      data-corner={corner}
      data-handle={corner}
      className="absolute z-30 flex items-center justify-center"
      style={{ width: hit, height: hit, cursor, ...edge }}
      onPointerDown={onPointerDown}
    >
      <span
        className="border-[#0A84FF] bg-white"
        style={{
          width: visible,
          height: visible,
          borderWidth: 1 / scale,
          borderStyle: "solid",
          boxSizing: "border-box",
        }}
      />
    </span>
  );
}

function CanvasItem({
  doc,
  element,
  scale,
  style,
  selected,
  focused,
  editing,
  layout,
  unitX,
  navTitles,
  onSelect,
  onEdit,
  onCommitText,
  onStartMove,
  onStartResize,
  onGestureEnd,
  onReplace,
  box,
  shiftMentionMode,
  mentionHovered,
  composerMentionHovered,
  dragging,
  hovered,
  desktopChrome,
  onDuplicate,
  onDelete,
  onAsk,
  fileDropHighlight,
  onHoverChange,
  onMentionHover,
  onShiftMentionPick,
  scrollContainerRef,
}: {
  doc: EditorDoc;
  element: EditorElement;
  scale: number;
  style: CSSProperties;
  selected: boolean;
  focused: boolean;
  editing: boolean;
  layout: LayoutName;
  unitX: number;
  navTitles: string[];
  onSelect: () => void;
  onEdit: () => void;
  onCommitText: (text: string) => void;
  onStartMove: (
    box: GridBox,
    event: ReactPointerEvent,
    origin: { x: number; y: number },
  ) => void;
  onStartResize: (
    box: GridBox,
    event: ReactPointerEvent,
    corner: ResizeHandleName,
  ) => void;
  onGestureEnd: () => void;
  onReplace?: () => void;
  box: GridBox;
  shiftMentionMode?: boolean;
  mentionHovered?: boolean;
  composerMentionHovered?: boolean;
  dragging?: boolean;
  hovered?: boolean;
  desktopChrome?: boolean;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onAsk?: () => void;
  fileDropHighlight?: boolean;
  onHoverChange?: (active: boolean) => void;
  onMentionHover?: (id: string | null) => void;
  onShiftMentionPick?: (elementId: string) => void;
  scrollContainerRef?: RefObject<HTMLElement | null>;
}) {
  const moveOrigin = useRef<{
    x: number;
    y: number;
    dragging: boolean;
  } | null>(null);
  const touchSelectRef = useRef<TouchSelectionSample | null>(null);
  const text = String(element.content.text ?? "");
  const size = Number(element.content.fontSize ?? 18);
  const shown = layout === "mobile" ? mobileFontSize(size) : size;
  const lineHeight = lineHeightForSizeStep(size as SizeStep);
  const family = String(element.content.fontFamily ?? "Inter");
  const src = assetUrl(doc, element.content.assetId as string | null);
  useEffect(() => {
    if (element.type === "text") ensureFontFace(family);
  }, [element.type, family]);

  const mentionLabel = mentionLabelForElement(element, doc);

  const onPointerDown = (event: ReactPointerEvent) => {
    if ((event.target as HTMLElement).closest("[data-resize-handle]")) return;
    if (event.shiftKey && onShiftMentionPick) {
      event.preventDefault();
      event.stopPropagation();
      onShiftMentionPick(element.id);
      return;
    }
    if (
      shouldPreventCanvasFocusSteal(
        typeof document !== "undefined" ? document.activeElement : null,
        event.target,
      )
    ) {
      event.preventDefault();
    }
    const scrollTop = scrollContainerRef?.current?.scrollTop ?? 0;
    if (layout === "mobile" && event.pointerType === "touch") {
      touchSelectRef.current = touchSelectionSample(event, scrollTop);
    } else {
      touchSelectRef.current = null;
      onSelect();
    }
    if (layout !== "mobile") {
      moveOrigin.current = {
        x: event.clientX,
        y: event.clientY,
        dragging: false,
      };
    } else {
      moveOrigin.current = null;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: ReactPointerEvent) => {
    if (layout === "mobile" || editing) return;
    if (!moveOrigin.current || moveOrigin.current.dragging) return;
    const dx = event.clientX - moveOrigin.current.x;
    const dy = event.clientY - moveOrigin.current.y;
    if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
    moveOrigin.current.dragging = true;
    onStartMove(box, event, {
      x: moveOrigin.current.x,
      y: moveOrigin.current.y,
    });
  };
  const endGesture = (event: ReactPointerEvent) => {
    const pending = touchSelectRef.current;
    if (
      pending &&
      layout === "mobile" &&
      event.pointerType === "touch"
    ) {
      const scrollTop = scrollContainerRef?.current?.scrollTop ?? 0;
      if (shouldSelectBlockOnTouchEnd(pending, event, scrollTop)) {
        onSelect();
      }
      touchSelectRef.current = null;
    }
    moveOrigin.current = null;
    const node = event.currentTarget;
    if (node.hasPointerCapture(event.pointerId)) {
      node.releasePointerCapture(event.pointerId);
    }
    onGestureEnd();
  };

  return (
    <div
      data-element={element.name}
      data-element-id={element.id}
      data-element-type={element.type}
      data-col={box.col}
      data-span={box.span}
      data-row={box.row}
      data-rows={box.rows}
      tabIndex={focused ? 0 : -1}
      className={cn(
        "relative min-w-0 outline-none transition-[transform,box-shadow] duration-150",
        selected && "outline outline-[1.5px] outline-[#0A84FF]",
        hovered &&
          !selected &&
          "outline outline-1 outline-[rgba(10,132,255,0.35)]",
        focused && !selected && "ring-1 ring-[#0A84FF]/35",
        fileDropHighlight && "outline outline-2 outline-[#0A84FF]",
        dragging &&
          "z-20 cursor-grabbing scale-[1.015] shadow-[0_8px_24px_rgba(10,10,10,0.10),0_2px_6px_rgba(10,10,10,0.06)]",
        !dragging &&
          !editing &&
          layout !== "mobile" &&
          !shiftMentionMode &&
          "cursor-grab",
        editing && element.type === "text" && "cursor-text",
        shiftMentionMode &&
          mentionHovered &&
          "bg-[rgba(10,10,10,0.03)] outline outline-[1.5px] outline-[#0A0A0A]",
        composerMentionHovered &&
          "outline outline-1 outline-[#0A0A0A]/35",
        shiftMentionMode && "cursor-copy",
        !editing && "select-none",
      )}
      style={{
        ...style,
        touchAction: layout === "mobile" ? "manipulation" : "none",
        zIndex: style.zIndex,
      }}
      onPointerDown={onPointerDown}
      onPointerEnter={() => {
        if (desktopChrome && !shiftMentionMode) onHoverChange?.(true);
        if (shiftMentionMode) onMentionHover?.(element.id);
      }}
      onPointerLeave={() => {
        if (desktopChrome && !shiftMentionMode) onHoverChange?.(false);
        if (shiftMentionMode) onMentionHover?.(null);
      }}
      onPointerMove={onPointerMove}
      onPointerUp={endGesture}
      onPointerCancel={endGesture}
      onLostPointerCapture={() => {
        moveOrigin.current = null;
      }}
      onDoubleClick={(event) => {
        event.stopPropagation();
        if (element.type === "image") onReplace?.();
        else if (element.type === "text") onEdit();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          onSelect();
        }
      }}
    >
      {hovered && desktopChrome ? (
        <span className="pointer-events-none absolute -top-6 left-0 z-20 whitespace-nowrap rounded-full border border-black/[0.08] bg-white/95 px-2 py-0.5 text-[11px] font-medium text-[#525252] shadow-[0_2px_8px_rgba(10,10,10,0.06)]">
          {blockHoverLabel(element)}
        </span>
      ) : null}
      {shiftMentionMode && mentionHovered ? (
        <span className="pointer-events-none absolute -top-7 left-0 z-10 whitespace-nowrap rounded-md border border-[#E5E5E5] bg-white px-2 py-0.5 text-[11px] text-[#525252] shadow-[0_2px_8px_rgba(10,10,10,0.06)]">
          + @{mentionLabel}
        </span>
      ) : null}
      {selected &&
      desktopChrome &&
      onDuplicate &&
      onDelete &&
      onAsk ? (
        <CanvasActionPill
          element={element}
          blockTopPx={(box.row - 1) * ROW_UNIT_PX}
          dragging={dragging}
          editing={editing}
          onEdit={onEdit}
          onReplace={onReplace}
          onDuplicate={onDuplicate}
          onAsk={onAsk}
          onDelete={onDelete}
        />
      ) : null}
      {selected && layout !== "mobile"
        ? (["nw", "n", "ne", "e", "se", "s", "sw", "w"] as const).map(
            (corner) => (
              <ResizeHandle
                key={corner}
                corner={corner}
                scale={scale}
                boxW={box.span * unitX}
                boxH={box.rows * ROW_UNIT_PX}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  event.preventDefault();
                  onStartResize(box, event, corner);
                }}
              />
            ),
          )
        : null}
      {element.type === "text" ? (
        editing ? (
          <textarea
            autoFocus
            defaultValue={text}
            className={cn(
              "w-full bg-transparent text-ink outline-none",
              layout === "mobile" && "text-[16px]",
            )}
            style={{
              fontSize: layout === "mobile" ? 16 : shown,
              lineHeight,
            }}
            onFocus={(event) => {
              if (element.content.sample === true) event.currentTarget.select();
            }}
            onBlur={(event) => onCommitText(event.target.value)}
          />
        ) : (
          <p
            className="whitespace-pre-line text-ink"
            style={{
              fontSize: shown,
              lineHeight,
              fontFamily: String(element.content.fontFamily ?? "Inter"),
              fontWeight:
                Number(element.content.fontWeight) === 500 ? 500 : 400,
              textAlign:
                (element.content.align as CSSProperties["textAlign"]) ?? "left",
            }}
          >
            {text}
          </p>
        )
      ) : null}
      {element.type === "image" ? (
        src ? (
          <img
            src={src}
            alt={String(element.content.alt ?? "")}
            className="absolute inset-0 h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          <div className="group/placeholder flex h-full min-h-16 flex-col items-center justify-center gap-2 rounded-[8px] bg-[#F5F4F0] px-3 py-4 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)] transition-[transform,box-shadow] duration-200 hover:-translate-y-px hover:shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08),0_6px_16px_rgba(10,10,10,0.06)]">
            <svg
              width="22"
              height="22"
              viewBox="0 0 16 16"
              aria-hidden
              className="text-[#737373]"
            >
              <rect
                x="2.25"
                y="2.75"
                width="11.5"
                height="10.5"
                rx="1"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
              />
              <path
                d="M3 11.25 6.25 8l2 1.75L9.5 8 13 11.25"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="text-center text-[13px] font-normal leading-4 text-[#737373]">
              {element.name}
            </span>
            <span className="text-[11px] font-medium text-[#A3A3A3] opacity-0 transition-opacity duration-150 group-hover/placeholder:opacity-100">
              Drop photo
            </span>
          </div>
        )
      ) : null}
      {element.type === "nav" ? (
        <ul className="flex flex-wrap justify-end gap-x-6 text-sm text-ink-2">
          {navTitles.map((title) => (
            <li key={title}>{title}</li>
          ))}
        </ul>
      ) : null}
      {element.type === "form" ? (
        <p className="text-sm text-ink">
          {String(element.content.buttonLabel ?? "Send")}
        </p>
      ) : null}
    </div>
  );
}
