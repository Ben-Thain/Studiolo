"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  cancelAssetUpload,
  confirmAssetUpload,
  createAssetUpload,
  refreshAssetReadUrls,
} from "@/app/(app)/sites/[siteId]/actions/assets";
import { readUrlRefreshDelayMs } from "@/lib/assets/read-url-refresh";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Dialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icons";
import { Menu } from "@/components/ui/menu";
import { Segmented } from "@/components/ui/segmented";
import { inverseChanges, mergeChanges, snapshotDoc } from "@/editor/changes";
import { applyCommand } from "@/editor/commands";
import { arrangeFromCode } from "@/editor/arrange-shortcuts";
import { GRID_COLUMNS } from "@/editor/grid";
import { orderedSectionsForPage } from "@/editor/section-order";
import { hydrateDraft } from "@/editor/persist";
import { authHref } from "@/lib/auth/next";
import { EditorInspector } from "./editor-inspector";
import type { AskComposerFieldHandle } from "./ask/ask-composer-field";
import {
  askReticleElementId,
  resolveAskScopeId,
  shouldClearChipDismissal,
  shouldKeepAskDockExpanded,
} from "@/lib/editor/ask-selection";
import {
  mentionLabelById,
  mentionLabelForElement,
} from "@/lib/ask/mention-label";
import type { MobileIslandPhase } from "@/lib/ask/mobile-island-state";
import { EditorStage } from "./editor-stage";
import {
  beginHistoryGroup,
  canRedo,
  canUndo,
  createHistory,
  endHistoryGroup,
  extendHistoryGroup,
  pushHistory,
  redo as redoHistory,
  undo as undoHistory,
  type HistoryState,
} from "@/editor/history";
import { IconButton } from "@/components/ui/icon-button";
import {
  createEditorPersist,
  restoreCrashDraft,
} from "@/lib/editor/persist-client";
import { useEditorShellSlots } from "./editor-shell-slots";
import { registerEditorFlush } from "./editor-flush";
import { EditorLayersList } from "./editor-layers-list";
import {
  MobileBlockActionBar,
  MobileEditorQuickActions,
  MobileSaveStatus,
  MobileTextEditSheet,
  MobileUndoChip,
} from "./editor-mobile-chrome";
import {
  useSiteShellChrome,
  useSuppressMobileEditorHeader,
  useSuppressSiteTabBar,
} from "./site-shell-chrome-context";
import {
  escDismissTarget,
  nudgeGridStep,
  shouldHandleCanvasKeyboard,
} from "@/lib/editor/interactions";

const AskEditorShell = dynamic(
  () =>
    import("./ask/ask-editor-shell").then((module) => module.AskEditorShell),
);

const MobileAddSheet = dynamic(
  () => import("./editor-mobile-chrome").then((module) => module.MobileAddSheet),
  { ssr: false },
);
const MobileAlignSheet = dynamic(
  () =>
    import("./editor-mobile-chrome").then((module) => module.MobileAlignSheet),
  { ssr: false },
);
const MobileAltSheet = dynamic(
  () => import("./editor-mobile-chrome").then((module) => module.MobileAltSheet),
  { ssr: false },
);
const MobileDeleteSheet = dynamic(
  () =>
    import("./editor-mobile-chrome").then((module) => module.MobileDeleteSheet),
  { ssr: false },
);
const MobileFontSheet = dynamic(
  () => import("./editor-mobile-chrome").then((module) => module.MobileFontSheet),
  { ssr: false },
);
const MobileLayersSheet = dynamic(
  () =>
    import("./editor-mobile-chrome").then((module) => module.MobileLayersSheet),
  { ssr: false },
);
const MobileLinkSheet = dynamic(
  () => import("./editor-mobile-chrome").then((module) => module.MobileLinkSheet),
  { ssr: false },
);
const MobileSizeSheet = dynamic(
  () => import("./editor-mobile-chrome").then((module) => module.MobileSizeSheet),
  { ssr: false },
);
import { usePhoneViewport } from "@/hooks/use-phone-viewport";
import { prepareImage } from "@/lib/images/prepare";
import { cn } from "@/lib/utils";
import type { EditorCommand } from "@/editor/command-types";
import type { EditorDoc, EditorElement, SaveStatus } from "@/editor/types";

type LayoutName = "desktop" | "mobile";

function uploadWithProgress(
  url: string,
  blob: Blob,
  onProgress: (pct: number) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("content-type", blob.type || "image/webp");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error("Could not upload the photo."));
    };
    xhr.onerror = () => reject(new Error("Could not upload the photo."));
    xhr.send(blob);
  });
}

function statusCopy(status: SaveStatus): string {
  if (status === "saving") return "Saving…";
  if (status === "offline") return "Offline — changes kept on this device";
  if (status === "error") return "Couldn't save";
  return "Saved";
}

function SaveStatusGlyph({
  status,
  reducedMotion,
}: {
  status: SaveStatus;
  reducedMotion: boolean;
}) {
  if (status === "offline" || status === "error") return null;
  if (status === "saving") {
    return (
      <svg
        width="12"
        height="12"
        viewBox="0 0 12 12"
        aria-hidden
        className={cn(
          "shrink-0 text-[#737373]",
          !reducedMotion && "studio-save-arc",
        )}
      >
        <circle
          cx="6"
          cy="6"
          r="4.25"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeDasharray="12 18"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      aria-hidden
      className={cn(
        "shrink-0 text-[#737373]",
        !reducedMotion && "studio-save-check",
      )}
    >
      <path
        d="M2.75 6.25 5.1 8.5 9.25 3.75"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function elementsIn(doc: EditorDoc, sectionId: string): EditorElement[] {
  return doc.elements
    .filter((element) => element.sectionId === sectionId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function EditorDesktop({
  siteId,
  pageId,
  initialDoc,
  initialLayout = "desktop",
  fromTemplate,
  siteName,
}: {
  siteId: string;
  pageId: string;
  initialDoc: EditorDoc;
  initialLayout?: LayoutName;
  fromTemplate?: string;
  siteName?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const toasted = useRef(false);
  const [doc, setDoc] = useState(initialDoc);
  const historyRef = useRef<HistoryState>(createHistory());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [layout, setLayout] = useState<LayoutName>(initialLayout);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reAuthOpen, setReAuthOpen] = useState(false);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [renameId, setRenameId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const addTriggerRef = useRef<HTMLDivElement>(null);
  const replaceRef = useRef(false);
  const dropPlacementRef = useRef<{
    sectionId: string;
    col: number;
    row: number;
  } | null>(null);
  const persistRef = useRef<ReturnType<typeof createEditorPersist> | null>(
    null,
  );
  const docRef = useRef(doc);
  const localEditEpoch = useRef(0);

  useEffect(() => {
    docRef.current = doc;
  }, [doc]);

  useEffect(() => {
    let active = true;
    const hydrateEpoch = localEditEpoch.current;
    const handle = createEditorPersist({
      siteId,
      doc: initialDoc,
      onDocRebased: (next) => {
        docRef.current = next;
        setDoc(next);
      },
      onSessionExpired: () => setReAuthOpen(true),
    });
    persistRef.current = handle;
    const unsub = handle.status.subscribe(() => {
      setStatus(handle.persister.getState().status);
    });
    void restoreCrashDraft(siteId)
      .then(() => hydrateDraft(handle.persister, initialDoc))
      .then((next) => {
        if (!active || localEditEpoch.current !== hydrateEpoch) return;
        docRef.current = next;
        setDoc(next);
      });
    registerEditorFlush(() => handle.flush());
    return () => {
      active = false;
      void handle.flush().catch(() => undefined);
      unsub();
      handle.dispose();
      registerEditorFlush(null);
    };
  }, [initialDoc, siteId]);

  useEffect(() => {
    if (!fromTemplate || toasted.current) return;
    toasted.current = true;
    toast({
      message: `${siteName ?? "Your site"} is ready. Replace the sample photos and words with your own.`,
      action: { label: "Got it", onClick: () => undefined },
      duration: 10_000,
      region: "site",
    });
    const url = new URL(window.location.href);
    url.searchParams.delete("from");
    router.replace(`${url.pathname}${url.search}`, { scroll: false });
  }, [fromTemplate, router, siteName, toast]);

  const {
    toolbarLeftHost,
    toolbarRightHost,
    layersHost,
    mobileSaveHost,
    mobileHeaderCenterHost,
    mobileHeaderActionsHost,
  } = useEditorShellSlots();
  const { tabBarVisible } = useSiteShellChrome();
  const [layersPanelOpen, setLayersPanelOpen] = useState(false);
  const [layersSheet, setLayersSheet] = useState(false);
  const [addSheet, setAddSheet] = useState(false);
  const [fontSheet, setFontSheet] = useState(false);
  const [sizeSheet, setSizeSheet] = useState(false);
  const [alignSheet, setAlignSheet] = useState(false);
  const [linkSheet, setLinkSheet] = useState(false);
  const [altSheet, setAltSheet] = useState(false);
  const [deleteSheet, setDeleteSheet] = useState(false);
  const [undoChip, setUndoChip] = useState(false);
  const [mobileAskExpanded, setMobileAskExpanded] = useState(false);
  const [mobileIslandPhase, setMobileIslandPhase] =
    useState<MobileIslandPhase>("resting");
  const [mobileCanvasInteractNonce, setMobileCanvasInteractNonce] = useState(0);
  const [textEditSheet, setTextEditSheet] = useState(false);
  const [chipDismissedFor, setChipDismissedFor] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [askCompareCanvas, setAskCompareCanvas] = useState<{
    comparing: boolean;
    beforeDoc: EditorDoc | null;
  }>({ comparing: false, beforeDoc: null });
  const canvasDoc =
    askCompareCanvas.comparing && askCompareCanvas.beforeDoc
      ? askCompareCanvas.beforeDoc
      : doc;

  const desktopStageRef = useRef<HTMLDivElement>(null);
  const mobileCanvasScrollRef = useRef<HTMLDivElement>(null);
  const askComposerRef = useRef<AskComposerFieldHandle>(null);
  const [mobileAskKeyboardLift, setMobileAskKeyboardLift] = useState(0);
  const [mobileAskInputFocused, setMobileAskInputFocused] = useState(false);
  const [shiftHeld, setShiftHeld] = useState(false);
  const [mentionHoverId, setMentionHoverId] = useState<string | null>(null);
  const [composerMentionHoverId, setComposerMentionHoverId] = useState<
    string | null
  >(null);
  const [canvasDragActive, setCanvasDragActive] = useState(false);
  const [askActivity, setAskActivity] = useState(false);
  const phone = usePhoneViewport();
  useSuppressSiteTabBar(
    "editor-block-actions",
    phone && Boolean(selectedId) && mobileIslandPhase === "resting",
  );
  useSuppressSiteTabBar(
    "editor-ask",
    phone && mobileIslandPhase !== "resting",
  );
  useSuppressMobileEditorHeader(
    "editor-ask-keyboard",
    phone &&
      mobileIslandPhase === "expanded" &&
      (mobileAskKeyboardLift > 0 || mobileAskInputFocused),
  );

  const openMobileAsk = useCallback(() => {
    setMobileAskExpanded(true);
    askComposerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!phone || !mobileAskExpanded || !selectedId) return;
    const scroller = mobileCanvasScrollRef.current;
    const node = document.querySelector(
      `[data-element-id="${selectedId}"]`,
    ) as HTMLElement | null;
    if (!scroller || !node) return;
    const id = window.requestAnimationFrame(() => {
      const scRect = scroller.getBoundingClientRect();
      const elRect = node.getBoundingClientRect();
      const reservedBottom = mobileAskKeyboardLift + 64;
      const visibleBottom = scRect.bottom - reservedBottom;
      const anchorY = scRect.top + (visibleBottom - scRect.top) * 0.35;
      const delta = elRect.top + elRect.height / 2 - anchorY;
      scroller.scrollBy({ top: delta, behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(id);
  }, [
    phone,
    mobileAskExpanded,
    selectedId,
    mobileAskKeyboardLift,
  ]);
  const [undoEnabled, setUndoEnabled] = useState(false);
  const [redoEnabled, setRedoEnabled] = useState(false);

  const syncHistoryUi = useCallback(() => {
    setUndoEnabled(canUndo(historyRef.current));
    setRedoEnabled(canRedo(historyRef.current));
  }, []);

  const askScopeId = resolveAskScopeId(selectedId, chipDismissedFor);

  const askScopeElement = askScopeId
    ? doc.elements.find((item) => item.id === askScopeId)
    : null;

  const selectCanvasElement = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      setChipDismissedFor((dismissed) =>
        shouldClearChipDismissal(id, dismissed) ? null : dismissed,
      );
      if (phone) {
        if (id === null) setMobileAskExpanded(false);
        setMobileCanvasInteractNonce((nonce) => nonce + 1);
      }
    },
    [phone],
  );

  const reticleElementId = askReticleElementId(askScopeId, {
    shiftMentionMode: !phone && shiftHeld,
    askBusy: askActivity,
    highlightActive: false,
  });

  const handTarget = useMemo((): import("./ask/ask-hand").AskHandTarget => {
    if (!reticleElementId || typeof document === "undefined") return null;
    const node = document.querySelector(
      `[data-element-id="${reticleElementId}"]`,
    );
    if (!node) return null;
    const rect = node.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      width: rect.width,
      height: rect.height,
    };
  }, [reticleElementId, doc]);

  const askDockPinExpanded = shouldKeepAskDockExpanded({
    selectedId,
    shiftMentionHintActive: shiftHeld,
    showSelectionChip: Boolean(askScopeElement),
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Shift") setShiftHeld(true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Shift") {
        setShiftHeld(false);
        setMentionHoverId(null);
      }
    };
    const onBlur = () => {
      setShiftHeld(false);
      setMentionHoverId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const handleShiftMentionPick = useCallback(
    (elementId: string) => {
      const label = mentionLabelById(docRef.current, elementId);
      if (!label) return;
      askComposerRef.current?.insertMention(elementId, label);
      askComposerRef.current?.focus();
    },
    [],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const getSaveStatus = useCallback(
    () => status as import("@/editor/types").SaveStatus,
    [status],
  );

  const beginUndoGroup = useCallback(() => {
    historyRef.current = beginHistoryGroup(historyRef.current);
  }, []);

  const endUndoGroup = useCallback(() => {
    historyRef.current = endHistoryGroup(historyRef.current);
  }, []);

  const beforeLast = useRef<ReturnType<typeof snapshotDoc> | null>(null);

  const bumpLocalEdits = useCallback(() => {
    localEditEpoch.current += 1;
  }, []);

  const runCommands = useCallback(
    async (commands: import("@/editor/command-types").EditorCommand[]) => {
      bumpLocalEdits();
      for (const command of commands) {
        const historyBefore = historyRef.current;
        if (historyBefore.groupDepth > 0 && !historyBefore.groupHasEntry) {
          beforeLast.current = snapshotDoc(docRef.current);
        }
        const result = applyCommand(docRef.current, command);
        docRef.current = result.doc;
        historyRef.current = extendHistoryGroup(
          historyRef.current,
          result.inverse,
        );
        persistRef.current?.queue(result.changes);
      }
      setDoc(docRef.current);
      syncHistoryUi();
    },
    [bumpLocalEdits, syncHistoryUi],
  );

  useEffect(() => {
    if (!layersHost) return;
    document
      .querySelector("[data-layers-fallback]")
      ?.setAttribute("hidden", "");
  }, [layersHost]);

  const run = useCallback(
    (command: EditorCommand, options?: { coalesce?: boolean }) => {
      bumpLocalEdits();
      const current = historyRef.current;
      if (current.groupDepth > 0 && !current.groupHasEntry) {
        beforeLast.current = snapshotDoc(docRef.current);
      }
      const before = snapshotDoc(docRef.current);
      const result = applyCommand(docRef.current, command);
      docRef.current = result.doc;
      setDoc(result.doc);
      if (options?.coalesce && current.past.length > 0) {
        const top = current.past[current.past.length - 1]!;
        const past = [...current.past];
        past[past.length - 1] = {
          inverse: mergeChanges(result.inverse, top.inverse),
        };
        historyRef.current = { ...current, past, future: [] };
        syncHistoryUi();
        persistRef.current?.queue(result.changes);
        return;
      }
      beforeLast.current = before;
      historyRef.current =
        current.groupDepth > 0
          ? extendHistoryGroup(current, result.inverse)
          : pushHistory(current, result.inverse);
      syncHistoryUi();
      persistRef.current?.queue(result.changes);
    },
    [bumpLocalEdits, syncHistoryUi],
  );

  const applyMobileTextAutofit = useCallback(
    (elementId: string, rows: number) => {
      const current = docRef.current.layouts.find(
        (item) =>
          item.elementId === elementId && item.breakpoint === "mobile",
      );
      if (!current || rows <= current.rows) return;
      const element = docRef.current.elements.find((e) => e.id === elementId);
      if (!element) return;
      void runCommands([
        {
          type: "resize",
          elementId,
          breakpoint: "mobile",
          col: current.col,
          row: current.row,
          span: current.span,
          rows,
        },
        { type: "restackSection", sectionId: element.sectionId },
      ]);
    },
    [runCommands],
  );

  const amend = useCallback(
    (command: EditorCommand) => {
      const prevDoc = snapshotDoc(docRef.current);
      const before = beforeLast.current;
      const result = applyCommand(docRef.current, command);
      docRef.current = result.doc;
      setDoc(result.doc);
      if (before && historyRef.current.past.length > 0) {
        const inverse = inverseChanges(result.doc, before);
        const past = historyRef.current.past.slice(0, -1);
        historyRef.current = {
          ...historyRef.current,
          past: [...past, { inverse }],
          future: [],
        };
      } else {
        beforeLast.current = prevDoc;
        historyRef.current = {
          ...historyRef.current,
          past: [...historyRef.current.past, { inverse: result.inverse }].slice(
            -50,
          ),
          future: [],
        };
      }
      persistRef.current?.queue(result.changes);
      syncHistoryUi();
    },
    [syncHistoryUi],
  );

  const undo = useCallback(() => {
    const current = historyRef.current;
    const inverse = current.past.at(-1)?.inverse;
    const result = undoHistory(docRef.current, current);
    if (!result) return;
    historyRef.current = result.history;
    docRef.current = result.doc;
    setDoc(result.doc);
    beforeLast.current = null;
    if (inverse) persistRef.current?.queue(inverse);
    syncHistoryUi();
  }, [syncHistoryUi]);

  const undoLastGroup = useCallback(() => {
    undo();
  }, [undo]);

  const redo = useCallback(() => {
    const current = historyRef.current;
    const forward = current.future[0];
    const result = redoHistory(docRef.current, current);
    if (!result || !forward) return;
    historyRef.current = result.history;
    docRef.current = result.doc;
    setDoc(result.doc);
    beforeLast.current = null;
    persistRef.current?.queue(forward);
    syncHistoryUi();
  }, [syncHistoryUi]);

  const targetSection = useCallback(() => {
    const sections = orderedSectionsForPage(docRef.current, pageId);
    return sections.find((section) => section.pageId === pageId) ?? sections[0];
  }, [pageId]);

  const addText = useCallback(() => {
    const section = targetSection();
    if (!section) return;
    const before = docRef.current.elements.length;
    run({
      type: "addElement",
      sectionId: section.id,
      elementType: "text",
      name: "Text",
      pageId,
    });
    const newest = docRef.current.elements.at(-1);
    if (newest && docRef.current.elements.length > before) {
      setSelectedId(newest.id);
      setEditingId(newest.id);
    }
  }, [pageId, run, targetSection]);

  const startImage = useCallback((replace: boolean) => {
    replaceRef.current = replace;
    setUploadError(null);
    fileRef.current?.click();
  }, []);

  const onFile = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      setUploading(true);
      setUploadError(null);
      let pendingAssetId: string | undefined;
      try {
        const prepared = await prepareImage(file);
        setUploadPreview(URL.createObjectURL(prepared.blob));
        const ticket = await createAssetUpload(siteId);
        if (!ticket.ok) throw new Error(ticket.error);
        pendingAssetId = ticket.assetId;
        await uploadWithProgress(ticket.signedUrl, prepared.blob, (pct) =>
          setUploadProgress(pct),
        );
        const confirmed = await confirmAssetUpload({
          siteId,
          assetId: ticket.assetId,
          bytes: prepared.bytes,
        });
        if (!confirmed.ok) throw new Error(confirmed.error);
        pendingAssetId = undefined;
        const withAsset = {
          ...docRef.current,
          assets: {
            ...(docRef.current.assets ?? {}),
            [ticket.assetId]: {
              path: confirmed.path,
              mime: "image/webp" as const,
              readUrl: confirmed.readUrl,
              readUrlExpiresAt: confirmed.readUrlExpiresAt,
            },
          },
        };
        docRef.current = withAsset;
        setDoc(withAsset);
        if (replaceRef.current && selectedId) {
          run({
            type: "updateContent",
            elementId: selectedId,
            content: { assetId: ticket.assetId },
          });
        } else {
          const section = targetSection();
          if (!section) return;
          const count = docRef.current.elements.length;
          run({
            type: "addElement",
            sectionId: section.id,
            elementType: "image",
            name: "Image",
            pageId,
            content: { assetId: ticket.assetId, alt: "", aspectLocked: true },
          });
          if (docRef.current.elements.length > count) {
            const newest = docRef.current.elements.at(-1);
            if (newest) {
              setSelectedId(newest.id);
              const placement = dropPlacementRef.current;
              dropPlacementRef.current = null;
              if (placement) {
                run({
                  type: "move",
                  elementId: newest.id,
                  breakpoint: layout,
                  col: placement.col,
                  row: placement.row,
                });
              }
            }
          }
        }
      } catch (error) {
        if (pendingAssetId) {
          await cancelAssetUpload(siteId, pendingAssetId).catch(
            () => undefined,
          );
        }
        setUploadError(
          error instanceof Error
            ? error.message
            : "Could not upload the photo.",
        );
      } finally {
        setUploading(false);
        setUploadPreview((current) => {
          if (current) URL.revokeObjectURL(current);
          return null;
        });
        if (fileRef.current) fileRef.current.value = "";
      }
    },
    [layout, pageId, run, selectedId, siteId, targetSection],
  );

  const handleDropImageFile = useCallback(
    (
      file: File,
      target:
        | { kind: "replace"; elementId: string }
        | { kind: "insert"; sectionId: string; col: number; row: number },
    ) => {
      if (target.kind === "replace") {
        setSelectedId(target.elementId);
        replaceRef.current = true;
      } else {
        replaceRef.current = false;
        dropPlacementRef.current = {
          sectionId: target.sectionId,
          col: target.col,
          row: target.row,
        };
      }
      void onFile(file);
    },
    [onFile],
  );

  const insertAtSection = useCallback(
    (sectionId: string, kind: "text" | "image" | "section") => {
      if (kind === "section") {
        const after = docRef.current.sections.find((s) => s.id === sectionId);
        if (!after) return;
        const pageSections = docRef.current.sections
          .filter((s) => s.pageId === pageId)
          .sort((a, b) => a.sortOrder - b.sortOrder);
        const idx = pageSections.findIndex((s) => s.id === sectionId);
        const next = pageSections[idx + 1];
        const sortOrder = next
          ? Math.floor((after.sortOrder + next.sortOrder) / 2) || after.sortOrder + 1
          : after.sortOrder + 1;
        run({ type: "addSection", pageId, name: "Section", sortOrder });
        return;
      }
      const before = docRef.current.elements.length;
      run({
        type: "addElement",
        sectionId,
        elementType: kind,
        name: kind === "text" ? "Text" : "Image",
        pageId,
      });
      const newest = docRef.current.elements.at(-1);
      if (newest && docRef.current.elements.length > before) {
        setSelectedId(newest.id);
        if (kind === "text") setEditingId(newest.id);
        run({
          type: "move",
          elementId: newest.id,
          breakpoint: layout,
          col: 1,
          row: 1,
        });
      }
    },
    [layout, pageId, run],
  );

  const reorderSelected = useCallback(
    (direction: -1 | 1) => {
      if (!selectedId) return;
      const element = docRef.current.elements.find(
        (item) => item.id === selectedId,
      );
      if (!element) return;
      const siblings = elementsIn(docRef.current, element.sectionId);
      const index = siblings.findIndex((item) => item.id === selectedId);
      const swap = siblings[index + direction];
      if (!swap) return;
      run({
        type: "reorderElement",
        elementId: selectedId,
        sortOrder: swap.sortOrder,
      });
      setUndoChip(true);
    },
    [run, selectedId],
  );

  const deleteSelected = useCallback(() => {
    if (!selectedId) return;
    run({ type: "deleteElement", elementId: selectedId });
    setSelectedId(null);
    setEditingId(null);
    setConfirmDelete(false);
  }, [run, selectedId]);

  useEffect(() => {
    const expiries = Object.values(doc.assets ?? {})
      .map((asset) => asset.readUrlExpiresAt)
      .filter((value): value is number => typeof value === "number");
    if (!expiries.length) return;
    const delay = readUrlRefreshDelayMs(Math.min(...expiries), Date.now());
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void refreshAssetReadUrls(siteId).then((next) => {
        if (cancelled || !next.ok) return;
        const assets = { ...docRef.current.assets };
        for (const [id, signed] of Object.entries(next.assets)) {
          const current = assets[id];
          if (!current) continue;
          assets[id] = { ...current, ...signed };
        }
        const withUrls = { ...docRef.current, assets };
        docRef.current = withUrls;
        setDoc(withUrls);
      });
    }, delay);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [doc.assets, siteId]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inField =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable ||
        Boolean(target?.closest("[data-ask-dock]"));
      const onCanvas =
        !target?.closest("[data-editor-toolbar-right]") &&
        !target?.closest("[data-editor-toolbar-left]") &&
        !target?.closest("button") &&
        (target?.closest("[data-editor-canvas]") || target === document.body);
      const meta = event.metaKey || event.ctrlKey;
      if (meta && event.key.toLowerCase() === "k") {
        event.preventDefault();
        askComposerRef.current?.focus();
        return;
      }
      if (inField) {
        if (event.key === "Escape" && editingId) {
          event.preventDefault();
          setEditingId(null);
        }
        return;
      }
      if (!shouldHandleCanvasKeyboard(document.activeElement)) return;
      if (meta && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        const step = escDismissTarget({ editingId, selectedId });
        if (step === "editing") {
          setEditingId(null);
        } else if (step === "selection") {
          setSelectedId(null);
          setConfirmDelete(false);
        } else {
          setConfirmDelete(false);
        }
        return;
      }
      if (
        !meta &&
        !event.altKey &&
        (event.key === "t" || event.key === "T") &&
        onCanvas
      ) {
        addText();
      }
      if (
        !meta &&
        !event.altKey &&
        (event.key === "i" || event.key === "I") &&
        onCanvas
      ) {
        startImage(false);
      }
      if (event.key === "F2" && selectedId) {
        event.preventDefault();
        setRenameId(selectedId);
      }
      if (!selectedId) return;
      if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        deleteSelected();
        return;
      }
      if (meta && event.key.toLowerCase() === "d") {
        event.preventDefault();
        run({ type: "duplicateElement", elementId: selectedId });
      }
      if (meta) {
        const to = arrangeFromCode(event.code, event.altKey);
        if (to) {
          event.preventDefault();
          run({
            type: "arrange",
            elementId: selectedId,
            breakpoint: layout,
            to,
          });
          return;
        }
      }
      const deltas: Record<string, [number, number]> = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, event.altKey ? 0 : -1],
        ArrowDown: [0, event.altKey ? 0 : 1],
      };
      const delta = deltas[event.key];
      if (!delta) return;
      if (
        event.altKey &&
        (event.key === "ArrowUp" || event.key === "ArrowDown")
      ) {
        const element = docRef.current.elements.find(
          (item) => item.id === selectedId,
        );
        if (!element) return;
        const siblings = elementsIn(docRef.current, element.sectionId);
        const index = siblings.findIndex((item) => item.id === selectedId);
        const next = index + (event.key === "ArrowUp" ? -1 : 1);
        const swap = siblings[next];
        if (!swap) return;
        event.preventDefault();
        run({
          type: "reorderElement",
          elementId: selectedId,
          sortOrder: swap.sortOrder,
        });
        return;
      }
      const box = docRef.current.layouts.find(
        (item) => item.elementId === selectedId && item.breakpoint === layout,
      );
      if (!box) return;
      const step = nudgeGridStep(event.shiftKey);
      event.preventDefault();
      run(
        {
          type: "move",
          elementId: selectedId,
          breakpoint: layout,
          col: Math.min(
            GRID_COLUMNS - box.span + 1,
            Math.max(1, box.col + delta[0] * step),
          ),
          row: Math.max(1, box.row + delta[1] * step),
        },
        { coalesce: event.repeat },
      );
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    addText,
    deleteSelected,
    editingId,
    layout,
    redo,
    run,
    selectedId,
    startImage,
    undo,
  ]);

  const page = doc.pages.find((item) => item.id === pageId);
  const selected = doc.elements.find((item) => item.id === selectedId) ?? null;
  const selectedSection = doc.sections.find(
    (section) => section.id === selected?.sectionId,
  );
  const navTitles = doc.pages
    .filter((item) => item.inNav)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item) => item.title);

  const switchLayout = (next: string) => {
    const value: LayoutName = next === "mobile" ? "mobile" : "desktop";
    setEditingId(null);
    setConfirmDelete(false);
    setLayout(value);
    const url = new URL(window.location.href);
    url.searchParams.set("layout", value);
    router.replace(`${url.pathname}?${url.searchParams.toString()}`);
  };

  const ghostControl =
    "inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[13px] font-medium text-[#525252] transition-colors hover:bg-black/[0.04] hover:text-[#0A0A0A]";

  const addMenu = (
    <Menu
      align="start"
      panelClassName="w-[248px]"
      boxedKbd
      trigger={
        <button type="button" className={cn(ghostControl, "gap-2")}>
          <Icon name="plus" size={16} />
          Add
        </button>
      }
      items={[
        {
          id: "text",
          label: "Text box",
          kbd: "T",
          icon: <Icon name="document" size={16} />,
          onSelect: addText,
        },
        {
          id: "image",
          label: "Image",
          kbd: "I",
          icon: <Icon name="image" size={16} />,
          onSelect: () => startImage(false),
        },
        { type: "separator", id: "sep" },
        {
          id: "note",
          label: "Adds to both layouts",
          disabled: true,
        },
      ]}
    />
  );

  const pagePickerItems = doc.pages
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item) => ({
      id: item.id,
      label: item.title,
      icon: item.id === pageId ? <Icon name="check" size={14} /> : undefined,
      onSelect: () => {
        void (async () => {
          await persistRef.current?.flush();
          router.push(`/sites/${siteId}/editor/${item.id}?layout=${layout}`);
        })();
      },
    }));

  const pageToolbar = (
    <div className="inline-flex max-w-full items-center rounded-full bg-[#F3F3F5] p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
      <Menu
        align="start"
        trigger={
          <button
            type="button"
            data-page-picker=""
            className="inline-flex h-8 max-w-[min(100%,180px)] items-center gap-1 rounded-full px-3 text-[13px] font-medium text-[#0A0A0A] hover:bg-black/[0.04]"
          >
            <span className="truncate">{page?.title}</span>
            <Icon name="chevron-down" size={14} className="shrink-0 text-[#737373]" />
          </button>
        }
        items={pagePickerItems}
      />
      <div className="mx-0.5 h-5 w-px shrink-0 bg-black/[0.06]" aria-hidden />
      <Segmented
        bare
        compact
        quiet
        label="Layout"
        value={layout}
        options={[
          { value: "desktop", label: "Desktop" },
          { value: "mobile", label: "Mobile" },
        ]}
        onChange={switchLayout}
      />
    </div>
  );

  const layersTree = (
    <div>
      <ul id="editor-layers-tree" aria-label="Layers" className="max-h-[min(60vh,480px)] overflow-y-auto py-1">
          {orderedSectionsForPage(doc, pageId).map((section) => (
            <li key={section.id}>
              <div
                className="flex h-8 cursor-grab items-center px-2 text-sm font-medium text-ink"
                onPointerDown={(event) => {
                  const startY = event.clientY;
                  const startOrder = section.sortOrder;
                  const move = (ev: PointerEvent) => {
                    if (Math.abs(ev.clientY - startY) < 12) return;
                    const sections = orderedSectionsForPage(
                      docRef.current,
                      pageId,
                    );
                    const index = sections.findIndex(
                      (item) => item.id === section.id,
                    );
                    const next = ev.clientY > startY ? index + 1 : index - 1;
                    const swap = sections[next];
                    if (!swap || swap.sortOrder === startOrder) return;
                    run({
                      type: "reorderSection",
                      sectionId: section.id,
                      sortOrder: swap.sortOrder,
                    });
                    window.removeEventListener("pointermove", move);
                  };
                  window.addEventListener("pointermove", move);
                  window.addEventListener(
                    "pointerup",
                    () => window.removeEventListener("pointermove", move),
                    { once: true },
                  );
                }}
              >
                <Icon
                  name="chevron-down"
                  size={16}
                  className="mr-1 text-ink-2"
                />
                {section.name}
              </div>
              <ul>
                {[...elementsIn(doc, section.id)]
                  .sort((a, b) => {
                    const zOf = (id: string) =>
                      doc.layouts.find(
                        (item) =>
                          item.elementId === id && item.breakpoint === layout,
                      )?.z ?? 0;
                    return zOf(b.id) - zOf(a.id);
                  })
                  .map((element) => (
                    <li key={element.id}>
                      <button
                        type="button"
                        className={cn(
                          "flex h-8 w-full items-center gap-2 rounded-control py-0 pr-2 pl-6 text-left text-sm text-ink",
                          element.id === selectedId && "bg-fill-selected",
                        )}
                        onClick={() => selectCanvasElement(element.id)}
                        onDoubleClick={() => setRenameId(element.id)}
                      >
                        <Icon
                          name={element.type === "image" ? "image" : "text"}
                          size={16}
                          className="text-ink-2"
                        />
                        {renameId === element.id ? (
                          <input
                            autoFocus
                            aria-label={`Rename ${element.name}`}
                            defaultValue={element.name}
                            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                            onClick={(event) => event.stopPropagation()}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                run({
                                  type: "renameLayer",
                                  elementId: element.id,
                                  name: event.currentTarget.value,
                                });
                                setRenameId(null);
                              }
                              if (event.key === "Escape") setRenameId(null);
                            }}
                            onBlur={() => setRenameId(null)}
                          />
                        ) : (
                          <span className="truncate">{element.name}</span>
                        )}
                      </button>
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
    </div>
  );

  const toolbarRight = (
    <div data-editor-status="" className="flex items-center gap-1">
      <IconButton
        label="Undo"
        size="desktop"
        disabled={!undoEnabled}
        className={cn(
          "size-8 rounded-[8px] border-0 bg-transparent text-[#525252] hover:bg-black/[0.04] hover:text-[#0A0A0A]",
          !undoEnabled && "text-[#A3A3A3] hover:bg-transparent",
        )}
        onClick={() => undo()}
      >
        <span className="text-[13px] font-medium leading-none">↶</span>
      </IconButton>
      <IconButton
        label="Redo"
        size="desktop"
        disabled={!redoEnabled}
        className={cn(
          "size-8 rounded-[8px] border-0 bg-transparent text-[#525252] hover:bg-black/[0.04] hover:text-[#0A0A0A]",
          !redoEnabled && "text-[#A3A3A3] hover:bg-transparent",
        )}
        onClick={() => redo()}
      >
        <span className="text-[13px] font-medium leading-none">↷</span>
      </IconButton>
      <span className="inline-flex items-center gap-1.5 px-1 text-[12px] tabular-nums leading-4 text-[#737373]">
        <SaveStatusGlyph status={status} reducedMotion={reducedMotion} />
        {statusCopy(status)}
      </span>
      {status === "error" ? (
        <button
          type="button"
          className={ghostControl}
          onClick={() => void persistRef.current?.flush()}
        >
          Retry
        </button>
      ) : null}
      <div ref={addTriggerRef} data-editor-add="" className="shrink-0">
        {addMenu}
      </div>
      <button
        type="button"
        className={cn(
          "inline-flex h-8 items-center rounded-full px-3 text-[13px] font-medium transition-colors",
          layersPanelOpen
            ? "bg-[#FFFFFF] text-[#0A0A0A] shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
            : "bg-[#F3F3F5] text-[#525252] hover:text-[#0A0A0A]",
        )}
        aria-expanded={layersPanelOpen}
        aria-controls="editor-layers-floating"
        onClick={() => setLayersPanelOpen((open) => !open)}
      >
        Layers
      </button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="hidden rounded-full bg-[#F3F3F5] px-3 text-[13px] font-medium text-[#525252] hover:bg-[#EFEFF1] hover:text-[#0A0A0A] min-[900px]:inline-flex"
        onClick={() => {
          void (async () => {
            await persistRef.current?.flush();
            router.push(
              `/sites/${siteId}/preview/${pageId}?layout=${layout}`,
            );
          })();
        }}
      >
        Preview
      </Button>
    </div>
  );

  const mobileBox = selected
    ? doc.layouts.find(
        (item) =>
          item.elementId === selected.id && item.breakpoint === "mobile",
      )
    : null;
  const linkValue = selected?.content.link
    ? String((selected.content.link as { value?: string }).value ?? "")
    : "";

  const mobilePagePicker = (
    <Menu
      align="start"
      trigger={
        <button
          type="button"
          data-page-picker=""
          className="inline-flex min-h-11 max-w-[min(100%,220px)] items-center gap-1 rounded-[10px] px-2 text-base font-medium leading-5 text-[#0A0A0A]"
        >
          <span className="truncate">{page?.title ?? "Page"}</span>
          <Icon name="chevron-down" size={16} className="shrink-0 text-[#6E6E73]" />
        </button>
      }
      items={pagePickerItems}
    />
  );

  const mobileUndoControl = (
    <button
      type="button"
      disabled={!undoEnabled}
      onClick={() => undo()}
      className={cn(
        "inline-flex min-h-11 items-center px-2 text-[13px] font-medium text-[#0A0A0A] disabled:text-[#C7C7CC]",
      )}
    >
      Undo
    </button>
  );

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/*,.heic,.heif"
        aria-label="Image file"
        className="sr-only"
        onChange={(event) => void onFile(event.target.files?.[0])}
      />
      {mobileSaveHost
        ? createPortal(
            <MobileSaveStatus
              status={status}
              onRetry={() => void persistRef.current?.flush()}
            />,
            mobileSaveHost,
          )
        : null}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col min-[900px]:hidden">
        <div
          ref={mobileCanvasScrollRef}
          data-mobile-canvas-scroller=""
          className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto bg-[#F7F7F7] py-2"
          onPointerUp={(event) => {
            if (event.pointerType === "touch" && event.target === event.currentTarget) {
              selectCanvasElement(null);
              setFocusedId(null);
            }
          }}
        >
          <EditorStage
            doc={canvasDoc}
            pageId={pageId}
            layout="mobile"
            scrollContainerRef={mobileCanvasScrollRef}
            navTitles={navTitles}
            label={`${page?.title ?? "Page"} page`}
            selectedId={selectedId}
            editingId={null}
            focusedId={focusedId}
            onSelect={selectCanvasElement}
            onFocus={setFocusedId}
            onEdit={(id) => {
              const el = doc.elements.find((item) => item.id === id);
              if (el?.type === "text") {
                selectCanvasElement(id);
                setTextEditSheet(true);
              }
            }}
            onCommitText={(elementId, text) => {
              const current = docRef.current.elements.find(
                (item) => item.id === elementId,
              );
              if (String(current?.content.text ?? "") === text) return;
              run({ type: "updateContent", elementId, content: { text } });
            }}
            onMove={(elementId, col, row) => {
              run({
                type: "move",
                elementId,
                breakpoint: "mobile",
                col,
                row,
              });
              setUndoChip(true);
            }}
            onReplace={() => startImage(true)}
            onResize={(elementId, box) => {
              run({
                type: "resize",
                elementId,
                breakpoint: "mobile",
                col: box.col,
                row: box.row,
                span: box.span,
                rows: box.rows,
              });
              setUndoChip(true);
            }}
            onAutofit={applyMobileTextAutofit}
            onMoveToSection={(elementId, sectionId, col, row) => {
              run({
                type: "moveToSection",
                elementId,
                sectionId,
                breakpoint: "mobile",
                col,
                row,
              });
              setUndoChip(true);
            }}
          />
        </div>
        {selected && mobileIslandPhase === "resting" ? (
          <MobileBlockActionBar
            element={selected}
            tabBarVisible={tabBarVisible}
            onEdit={() => {
              if (selected.type === "text") setTextEditSheet(true);
              else if (selected.type === "image") startImage(true);
            }}
            onReplace={() => startImage(true)}
            onMoveUp={() => reorderSelected(-1)}
            onMoveDown={() => reorderSelected(1)}
            onDelete={() => setDeleteSheet(true)}
            onAsk={openMobileAsk}
            onUnselect={() => selectCanvasElement(null)}
          />
        ) : null}
        {!selectedId && mobileIslandPhase === "resting" ? (
          <MobileEditorQuickActions
            tabBarVisible={tabBarVisible}
            onLayers={() => setLayersSheet(true)}
            onAdd={() => setAddSheet(true)}
          />
        ) : null}
        <MobileUndoChip
          visible={undoChip}
          tabBarVisible={tabBarVisible}
          onUndo={() => {
            undo();
            setUndoChip(false);
          }}
        />
        {selected?.type === "text" ? (
          <MobileTextEditSheet
            open={textEditSheet}
            value={String(selected.content.text ?? "")}
            onClose={() => setTextEditSheet(false)}
            onSave={(text) => {
              if (String(selected.content.text ?? "") === text) return;
              run({
                type: "updateContent",
                elementId: selected.id,
                content: { text },
              });
            }}
          />
        ) : null}
        {phone ? (
          <AskEditorShell
            getDoc={() => docRef.current}
            variant="mobile"
            siteId={siteId}
            pageId={pageId}
            view="mobile"
            doc={doc}
            selection={askScopeId}
            showSelectionChip={Boolean(askScopeElement)}
            selectionLabel={
              askScopeElement
                ? mentionLabelForElement(askScopeElement, doc)
                : undefined
            }
            onClearSelection={() => {
              if (selectedId) setChipDismissedFor(selectedId);
            }}
            targetRect={handTarget}
            reducedMotion={reducedMotion}
            getSaveStatus={getSaveStatus}
            runCommands={runCommands}
            beginUndoGroup={beginUndoGroup}
            endUndoGroup={endUndoGroup}
            undoLastGroup={undoLastGroup}
            canUndoLastGroup={undoEnabled}
            onCompareCanvas={setAskCompareCanvas}
            onAskActivityChange={setAskActivity}
            onComposerMentionHover={setComposerMentionHoverId}
            pinAskDockExpanded={askDockPinExpanded}
            mobileIslandExpanded={mobileAskExpanded}
            onMobileIslandExpandedChange={setMobileAskExpanded}
            tabBarVisible={tabBarVisible}
            blockActionBarVisible={Boolean(selected && mobileIslandPhase === "resting")}
            blockLabel={
              askScopeElement
                ? mentionLabelForElement(askScopeElement, doc)
                : null
            }
            onMobileIslandPhaseChange={setMobileIslandPhase}
            mobileCanvasInteractNonce={mobileCanvasInteractNonce}
            onMobileAskKeyboardLiftChange={setMobileAskKeyboardLift}
            onMobileAskInputFocusedChange={setMobileAskInputFocused}
            composerRef={askComposerRef}
          />
        ) : null}
        <MobileLayersSheet
          open={layersSheet}
          onClose={() => setLayersSheet(false)}
          onReset={() => {
            run({ type: "resetMobileAuto", pageId });
            setUndoChip(true);
          }}
        >
          <EditorLayersList
            doc={doc}
            pageId={pageId}
            layout="mobile"
            selectedId={selectedId}
            onSelect={(id) => {
              setSelectedId(id);
              setLayersSheet(false);
            }}
            renameId={renameId}
            onRenameStart={setRenameId}
            onRenameCommit={(id, name) =>
              run({ type: "renameLayer", elementId: id, name })
            }
            onRenameEnd={() => setRenameId(null)}
            onReorderSection={(sectionId, sortOrder) =>
              run({ type: "reorderSection", sectionId, sortOrder })
            }
          />
        </MobileLayersSheet>
        <MobileAddSheet
          open={addSheet}
          onClose={() => setAddSheet(false)}
          onText={addText}
          onImage={() => startImage(false)}
        />
        {selected?.type === "text" ? (
          <>
            <MobileFontSheet
              open={fontSheet}
              value={String(selected.content.fontFamily ?? "Inter")}
              onClose={() => setFontSheet(false)}
              onPick={(font) =>
                run({
                  type: "updateContent",
                  elementId: selected.id,
                  content: { fontFamily: font },
                })
              }
            />
            <MobileSizeSheet
              open={sizeSheet}
              value={Number(selected.content.fontSize ?? 18)}
              onClose={() => setSizeSheet(false)}
              onPick={(size) =>
                run({
                  type: "updateContent",
                  elementId: selected.id,
                  content: { fontSize: size },
                })
              }
            />
            <MobileAlignSheet
              open={alignSheet}
              value={String(selected.content.align ?? "left")}
              onClose={() => setAlignSheet(false)}
              onPick={(align) =>
                run({
                  type: "updateContent",
                  elementId: selected.id,
                  content: { align },
                })
              }
            />
          </>
        ) : null}
        <MobileLinkSheet
          open={linkSheet}
          value={linkValue}
          onClose={() => setLinkSheet(false)}
          onSave={(value) => {
            if (!selected) return;
            const trimmed = value.trim();
            if (!trimmed) {
              run({
                type: "setLink",
                elementId: selected.id,
                link: null,
              });
              return;
            }
            const kind = trimmed.includes("@")
              ? "email"
              : trimmed.startsWith("http")
                ? "url"
                : "page";
            run({
              type: "setLink",
              elementId: selected.id,
              link: { kind, value: trimmed },
            });
          }}
        />
        <MobileAltSheet
          open={altSheet}
          value={String(selected?.content.alt ?? "")}
          onClose={() => setAltSheet(false)}
          onSave={(alt) => {
            if (!selected) return;
            run({
              type: "updateContent",
              elementId: selected.id,
              content: { alt },
            });
          }}
        />
        <MobileDeleteSheet
          open={deleteSheet}
          onClose={() => setDeleteSheet(false)}
          onConfirm={() => {
            if (!selectedId) return;
            run({ type: "deleteElement", elementId: selectedId });
            setSelectedId(null);
            setUndoChip(true);
          }}
        />
      </div>
      <div className="relative hidden min-h-0 min-w-0 flex-1 flex-col min-[900px]:flex">
      <div
        ref={desktopStageRef}
        className={cn(
          "studio-dot-backdrop min-h-0 min-w-0 flex-1 overflow-y-auto px-8 py-6 pb-36",
          (canvasDragActive || askActivity) && "studio-dot-backdrop--intense",
          askCompareCanvas.comparing && "pointer-events-none select-none",
        )}
        data-editor-canvas-scroll=""
      >
        {layersPanelOpen ? (
          <div
            id="editor-layers-floating"
            className="pointer-events-none absolute left-6 top-5 z-30 w-[248px]"
          >
            <div className="pointer-events-auto studio-popover-enter overflow-hidden rounded-[14px] border border-black/[0.08] bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_28px_rgba(0,0,0,0.08)]">
              <div className="flex items-center justify-between border-b border-black/[0.06] px-3 py-2">
                <span className="text-[11px] font-medium uppercase tracking-wide text-[#737373]">
                  Layers
                </span>
                <button
                  type="button"
                  className="rounded-full px-2 py-0.5 text-[12px] text-[#525252] hover:bg-black/[0.04]"
                  onClick={() => setLayersPanelOpen(false)}
                >
                  Close
                </button>
              </div>
              {layersTree}
            </div>
          </div>
        ) : null}
        <div
          key={askCompareCanvas.comparing ? "compare" : "live"}
          data-compare-active={askCompareCanvas.comparing ? "" : undefined}
          className="studio-canvas-compare mx-auto w-full"
        >
        <EditorStage
          doc={canvasDoc}
          pageId={pageId}
          layout={layout}
          navTitles={navTitles}
          label={`${page?.title ?? "Page"} page`}
          selectedId={selectedId}
          editingId={editingId}
          focusedId={focusedId}
          showCompareOriginalPill={askCompareCanvas.comparing}
          onDragActiveChange={setCanvasDragActive}
          onSelect={selectCanvasElement}
          onFocus={setFocusedId}
          onEdit={setEditingId}
          onCommitText={(elementId, text) => {
            const current = docRef.current.elements.find(
              (item) => item.id === elementId,
            );
            if (String(current?.content.text ?? "") === text) return;
            run({ type: "updateContent", elementId, content: { text } });
          }}
          onMove={(elementId, col, row) =>
            run({ type: "move", elementId, breakpoint: layout, col, row })
          }
          onReplace={() => startImage(true)}
          onResize={(elementId, box) => {
            const element = docRef.current.elements.find(
              (item) => item.id === elementId,
            );
            run({
              type: "resize",
              elementId,
              breakpoint: layout,
              col: box.col,
              row: box.row,
              span: box.span,
              rows: box.rows,
            });
            toast({
              message:
                element?.type === "image"
                  ? "Image resized"
                  : "Text box resized",
              action: { label: "Undo", onClick: () => undo() },
              region: "site",
            });
          }}
          onAutofit={(elementId, rows) => {
            if (historyRef.current.past.length === 0) return;
            const current = docRef.current.layouts.find(
              (item) =>
                item.elementId === elementId && item.breakpoint === layout,
            );
            if (!current || rows <= current.rows) return;
            amend({
              type: "resize",
              elementId,
              breakpoint: layout,
              col: current.col,
              row: current.row,
              span: current.span,
              rows,
            });
          }}
          onMoveToSection={(elementId, sectionId, col, row) =>
            run({
              type: "moveToSection",
              elementId,
              sectionId,
              breakpoint: layout,
              col,
              row,
            })
          }
          shiftMentionMode={!phone && shiftHeld}
          mentionHoverId={mentionHoverId}
          composerMentionHoverId={composerMentionHoverId}
          onMentionHover={setMentionHoverId}
          onShiftMentionPick={handleShiftMentionPick}
          enableDesktopChrome={!phone && layout === "desktop"}
          onDuplicate={(elementId) =>
            run({ type: "duplicateElement", elementId })
          }
          onDelete={() => deleteSelected()}
          onAskElement={(elementId) => {
            selectCanvasElement(elementId);
            askComposerRef.current?.focus();
          }}
          onDropImageFile={handleDropImageFile}
          onInsertAtSection={insertAtSection}
        />
        </div>
        {uploadError ? (
          <p className="mt-3 text-sm text-error">
            {uploadError}{" "}
            <button
              type="button"
              className="underline"
              onClick={() => startImage(replaceRef.current)}
            >
              Try again
            </button>
          </p>
        ) : null}
        {uploading ? (
          <div className="mt-3 flex w-48 items-center gap-2">
            {uploadPreview ? (
              // Local preview of the file being uploaded; not a content image.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={uploadPreview}
                alt=""
                className="h-10 w-10 rounded-control object-cover"
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="text-xs text-ink-3">Uploading…</p>
              <div
                className="mt-1 h-1 overflow-hidden rounded bg-surface-2"
                role="progressbar"
                aria-valuenow={uploadProgress}
              >
                <div
                  className="h-full bg-ink transition-[width]"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          </div>
        ) : null}
      </div>
        {layout === "mobile" ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 z-[35] h-32 bg-gradient-to-t from-[#F7F7F5]/95 via-[#F7F7F5]/60 to-transparent"
          />
        ) : null}
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-40 flex justify-center px-6 pb-[env(safe-area-inset-bottom,0px)]">
          <div className="pointer-events-auto w-full max-w-[520px]">
            <AskEditorShell
              getDoc={() => docRef.current}
              variant="desktop"
              siteId={siteId}
              pageId={pageId}
              view={layout}
              doc={doc}
              selection={askScopeId}
              showSelectionChip={Boolean(askScopeElement)}
              selectionLabel={askScopeElement?.name}
              onClearSelection={() => {
                if (selectedId) setChipDismissedFor(selectedId);
              }}
              targetRect={handTarget}
              reducedMotion={reducedMotion}
              getSaveStatus={getSaveStatus}
              runCommands={runCommands}
              beginUndoGroup={beginUndoGroup}
              endUndoGroup={endUndoGroup}
              undoLastGroup={undoLastGroup}
              canUndoLastGroup={undoEnabled}
              composerRef={askComposerRef}
              shiftMentionHintActive={shiftHeld}
              onCompareCanvas={setAskCompareCanvas}
              onAskActivityChange={setAskActivity}
              onComposerMentionHover={setComposerMentionHoverId}
              pinAskDockExpanded={askDockPinExpanded}
            />
          </div>
        </div>
      {selected ? (
        <EditorInspector
          doc={doc}
          pageTitle={page?.title ?? "Page"}
          layout={layout}
          element={selected}
          sectionName={selectedSection?.name ?? ""}
          onRun={run}
          onReplace={() => startImage(true)}
          onDelete={() => setConfirmDelete(true)}
        />
      ) : null}
      {toolbarLeftHost && !phone
        ? createPortal(pageToolbar, toolbarLeftHost)
        : null}
      {toolbarRightHost && !phone
        ? createPortal(toolbarRight, toolbarRightHost)
        : null}
      {mobileHeaderCenterHost && phone
        ? createPortal(mobilePagePicker, mobileHeaderCenterHost)
        : null}
      {mobileHeaderActionsHost && phone
        ? createPortal(mobileUndoControl, mobileHeaderActionsHost)
        : null}
      {layersHost && !phone
        ? createPortal(<span className="sr-only" aria-hidden />, layersHost)
        : null}
      </div>
      <Dialog
        open={reAuthOpen}
        onClose={() => undefined}
        title="Sign in to keep editing"
        lead="Your session ended. Sign in again to save your changes."
        actions={
          <Button
            href={authHref("/login", `/sites/${siteId}/editor/${pageId}`)}
          >
            Sign in
          </Button>
        }
      />
      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this item?"
        lead="It will be removed from the desktop and mobile layouts."
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (selectedId)
                  run({ type: "deleteElement", elementId: selectedId });
                setSelectedId(null);
                setConfirmDelete(false);
              }}
            >
              Delete
            </Button>
          </>
        }
      />
    </>
  );
}
