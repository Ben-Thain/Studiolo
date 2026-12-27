"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { EditorCommand } from "@/editor/command-types";
import type { EditorDoc, SaveStatus } from "@/editor/types";
import type { AskView } from "@/lib/ask/types";
import { ASK_COPY } from "@/lib/ask/copy";
import {
  createEmptyComposer,
  serializeComposer,
  segmentsFromPlainText,
  type ComposerSegment,
} from "@/lib/ask/composer";
import { AskBar } from "./ask-bar";
import { AskMobileIsland } from "./ask-mobile-island";
import type { MobileIslandPhase } from "@/lib/ask/mobile-island-state";
import { AskHand, type AskHandTarget } from "./ask-hand";
import { AskLimitDialog } from "./ask-limit-dialog";
import {
  AskMotionPlayer,
  type AskMotionItem,
} from "./ask-motion-player";
import { AskCompletionHighlights } from "./ask-completion-highlights";
import type { AskComposerFieldHandle } from "./ask-composer-field";
import { useAskAttachments } from "./use-ask-attachments";
import { useAskController } from "./use-ask-controller";
import { askReticleElementId } from "@/lib/editor/ask-selection";
import {
  kineticKindForAction,
  measureElementTarget,
  primaryElementId,
  runKineticMaterialisation,
} from "./ask-motion-dom";

const TESTING_OVERRIDE_KEY = "studiolo:ask-testing-override";

export type AskEditorShellProps = {
  variant?: "desktop" | "mobile";
  siteId: string;
  pageId: string;
  view: AskView;
  doc: EditorDoc;
  selection: string | null;
  showSelectionChip: boolean;
  selectionLabel?: string;
  onClearSelection?: () => void;
  targetRect: AskHandTarget;
  reducedMotion: boolean;
  getSaveStatus: () => SaveStatus;
  runCommands: (commands: EditorCommand[]) => void | Promise<void>;
  beginUndoGroup: () => void;
  endUndoGroup: () => void;
  undoLastGroup?: () => void;
  canUndoLastGroup?: boolean;
  onHandTarget?: (actionIndex: number) => AskHandTarget;
  composerRef?: React.RefObject<AskComposerFieldHandle | null>;
  shiftMentionHintActive?: boolean;
  onCompareCanvas?: (payload: {
    comparing: boolean;
    beforeDoc: EditorDoc | null;
  }) => void;
  getDoc: () => EditorDoc;
  onAskActivityChange?: (active: boolean) => void;
  onComposerMentionHover?: (elementId: string | null) => void;
  pinAskDockExpanded?: boolean;
  mobileIslandExpanded?: boolean;
  onMobileIslandExpandedChange?: (expanded: boolean) => void;
  tabBarVisible?: boolean;
  blockLabel?: string | null;
  onMobileIslandPhaseChange?: (phase: MobileIslandPhase) => void;
  /** Bumped when the mobile canvas is tapped to dismiss the done capsule. */
  mobileCanvasInteractNonce?: number;
  onMobileAskKeyboardLiftChange?: (liftPx: number) => void;
  onMobileAskInputFocusedChange?: (focused: boolean) => void;
};

function cloneEditorDoc(doc: EditorDoc): EditorDoc {
  return structuredClone(doc);
}

function isTextEntryFocused(): boolean {
  if (typeof document === "undefined") return false;
  const el = document.activeElement;
  if (!el) return false;
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    return true;
  }
  return (
    el instanceof HTMLElement &&
    el.getAttribute("role") === "textbox" &&
    el.isContentEditable
  );
}

function readTestingOverride(): boolean {
  if (typeof sessionStorage === "undefined") return false;
  return sessionStorage.getItem(TESTING_OVERRIDE_KEY) === "1";
}

function writeTestingOverride(on: boolean) {
  if (typeof sessionStorage === "undefined") return;
  if (on) sessionStorage.setItem(TESTING_OVERRIDE_KEY, "1");
  else sessionStorage.removeItem(TESTING_OVERRIDE_KEY);
}

function elementIdsFromCommands(commands: EditorCommand[]): string[] {
  const ids: string[] = [];
  for (const command of commands) {
    if ("elementId" in command && typeof command.elementId === "string") {
      if (!ids.includes(command.elementId)) ids.push(command.elementId);
    }
  }
  return ids;
}

export function AskEditorShell({
  variant = "desktop",
  siteId,
  pageId,
  view,
  doc,
  selection,
  showSelectionChip,
  selectionLabel,
  onClearSelection,
  targetRect,
  reducedMotion,
  getSaveStatus,
  runCommands,
  beginUndoGroup,
  endUndoGroup,
  undoLastGroup,
  canUndoLastGroup,
  onHandTarget,
  composerRef,
  shiftMentionHintActive,
  onCompareCanvas,
  getDoc,
  onAskActivityChange,
  onComposerMentionHover,
  pinAskDockExpanded = false,
  mobileIslandExpanded = false,
  onMobileIslandExpandedChange,
  tabBarVisible = true,
  blockLabel = null,
  onMobileIslandPhaseChange,
  mobileCanvasInteractNonce = 0,
  onMobileAskKeyboardLiftChange,
  onMobileAskInputFocusedChange,
}: AskEditorShellProps) {
  const [segments, setSegments] = useState<ComposerSegment[]>(
    createEmptyComposer,
  );
  const restoreDraftRef = useRef<ComposerSegment[] | null>(null);
  const appliedElementsRef = useRef<string[]>([]);
  const [highlightIds, setHighlightIds] = useState<string[]>([]);
  const [motionQueue, setMotionQueue] = useState<AskMotionItem[]>([]);
  const [motionHandRect, setMotionHandRect] = useState<AskHandTarget>(null);
  const [limitOpen, setLimitOpen] = useState(false);
  const [limitDismissed, setLimitDismissed] = useState(false);
  const [testingOverride, setTestingOverride] = useState(() =>
    readTestingOverride(),
  );
  const [placedPhotoCount, setPlacedPhotoCount] = useState(0);
  const [undoPreview, setUndoPreview] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [hasBeforeSnapshot, setHasBeforeSnapshot] = useState(false);
  const motionEpoch = useRef(0);
  const beforeDocRef = useRef<EditorDoc | null>(null);
  const [sendFocusId, setSendFocusId] = useState<string | null>(null);
  const [thinkingRect, setThinkingRect] = useState<AskHandTarget>(null);
  const doneCapsuleInteractionRef = useRef(false);
  const [doneDismissScheduleKey, setDoneDismissScheduleKey] = useState(0);
  const [doneDismissMs, setDoneDismissMs] = useState(5500);
  const [doneInteractionActive, setDoneInteractionActive] = useState(false);
  const [reverseUndoIds, setReverseUndoIds] = useState<string[]>([]);
  const preferShortDoneDismissRef = useRef(false);
  const isMobileShell = variant === "mobile";

  const attachments = useAskAttachments(siteId);

  const appendMotion = useCallback(
    (item: Omit<AskMotionItem, "id">) => {
      motionEpoch.current += 1;
      setMotionQueue((prev) => [
        ...prev,
        { ...item, id: `${motionEpoch.current}` },
      ]);
    },
    [],
  );

  const onAction = useCallback(
    async (
      action: AskMotionItem["action"],
      commands: EditorCommand[],
      meta: { index: number },
    ) => {
      if (action.a === "addImage") {
        setPlacedPhotoCount((n) => n + 1);
      }
      appliedElementsRef.current = [
        ...appliedElementsRef.current,
        ...elementIdsFromCommands(commands),
      ];
      const elementId = primaryElementId(commands, action);
      const nextRect =
        (elementId ? measureElementTarget(elementId) : null) ??
        onHandTarget?.(meta.index) ??
        targetRect;
      setMotionHandRect(nextRect);
      await runCommands(commands);
      if (elementId) {
        runKineticMaterialisation(
          elementId,
          kineticKindForAction(action),
          reducedMotion,
        );
      }
      if (!reducedMotion) {
        await new Promise((resolve) => window.setTimeout(resolve, 160));
      }
      appendMotion({ action, commands: [] });
    },
    [
      appendMotion,
      onHandTarget,
      reducedMotion,
      runCommands,
      targetRect,
    ],
  );

  const controller = useAskController({
    doc,
    getDoc,
    getSaveStatus,
    beginUndoGroup,
    endUndoGroup,
    onAction,
    onAsk: () => {},
    onNone: () => {
      setSegments(createEmptyComposer());
    },
    onAppliedSummary: () => {
      attachments.clear();
    },
  });

  useLayoutEffect(() => {
    if (controller.state !== "sending" || motionHandRect || !sendFocusId) {
      const id = window.requestAnimationFrame(() => setThinkingRect(null));
      return () => window.cancelAnimationFrame(id);
    }
    const id = window.requestAnimationFrame(() => {
      setThinkingRect(measureElementTarget(sendFocusId));
    });
    return () => window.cancelAnimationFrame(id);
  }, [controller.state, motionHandRect, sendFocusId]);

  const reticleElementId = askReticleElementId(selection, {
    shiftMentionMode: Boolean(shiftMentionHintActive),
    askBusy:
      controller.state === "sending" || controller.state === "streaming",
    highlightActive: highlightIds.length > 0,
  });
  const reticleRect =
    reticleElementId && typeof document !== "undefined"
      ? measureElementTarget(reticleElementId)
      : null;
  const handRect =
    motionHandRect ?? thinkingRect ?? reticleRect ?? targetRect;
  const handBreathing =
    controller.state === "sending" && !motionHandRect && Boolean(thinkingRect);

  const dismissDone = useCallback(() => {
    setUndoPreview(false);
    setHighlightIds([]);
    setComparing(false);
    setHasBeforeSnapshot(false);
    beforeDocRef.current = null;
    onCompareCanvas?.({ comparing: false, beforeDoc: null });
    controller.resetTurn();
  }, [controller, onCompareCanvas]);

  useEffect(() => {
    if (!isMobileShell || mobileCanvasInteractNonce === 0) return;
    if (controller.state === "done" && controller.lastDoneApplied > 0) {
      dismissDone();
    }
  }, [
    isMobileShell,
    mobileCanvasInteractNonce,
    dismissDone,
    controller.state,
    controller.lastDoneApplied,
  ]);

  const showDoneCapsule =
    controller.state === "done" &&
    controller.lastDoneApplied > 0 &&
    !controller.error;

  const onDoneCapsuleInteraction = useCallback((active: boolean) => {
    doneCapsuleInteractionRef.current = active;
    setDoneInteractionActive(active);
    setDoneDismissScheduleKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (!showDoneCapsule) {
      preferShortDoneDismissRef.current = false;
      doneCapsuleInteractionRef.current = false;
      return;
    }

    const paused = doneCapsuleInteractionRef.current || comparing;
    if (paused) {
      preferShortDoneDismissRef.current = true;
      return;
    }

    const delayMs = isMobileShell
      ? 4000
      : preferShortDoneDismissRef.current
        ? 3500
        : 5500;
    setDoneDismissMs(delayMs);
    const id = window.setTimeout(() => {
      dismissDone();
    }, delayMs);
    return () => window.clearTimeout(id);
  }, [showDoneCapsule, comparing, doneDismissScheduleKey, dismissDone]);

  const setCompareActive = useCallback(
    (active: boolean) => {
      setComparing(active);
      if (!onCompareCanvas) return;
      if (active && beforeDocRef.current) {
        onCompareCanvas({
          comparing: true,
          beforeDoc: beforeDocRef.current,
        });
      } else {
        onCompareCanvas({ comparing: false, beforeDoc: null });
      }
    },
    [onCompareCanvas],
  );

  useEffect(() => {
    const done =
      controller.state === "done" && controller.lastDoneApplied > 0;
    if (!done || !beforeDocRef.current) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Alt" || isTextEntryFocused()) return;
      event.preventDefault();
      setCompareActive(true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === "Alt") setCompareActive(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [controller.state, controller.lastDoneApplied, setCompareActive]);

  useEffect(() => {
    const onWindowBlur = () => setCompareActive(false);
    window.addEventListener("blur", onWindowBlur);
    return () => window.removeEventListener("blur", onWindowBlur);
  }, [setCompareActive]);

  const stopRef = useRef(controller.stop);
  const endUndoGroupRef = useRef(endUndoGroup);

  useEffect(() => {
    stopRef.current = controller.stop;
    endUndoGroupRef.current = endUndoGroup;
  }, [controller.stop, endUndoGroup]);

  useEffect(() => {
    return () => {
      stopRef.current();
      endUndoGroupRef.current();
      onCompareCanvas?.({ comparing: false, beforeDoc: null });
    };
  }, [onCompareCanvas]);

  const captureBeforeDoc = useCallback(() => {
    beforeDocRef.current = cloneEditorDoc(getDoc());
    setHasBeforeSnapshot(true);
  }, [getDoc]);

  useEffect(() => {
    if (
      controller.state === "error" &&
      controller.appliedCount === 0 &&
      restoreDraftRef.current
    ) {
      setSegments(restoreDraftRef.current);
      restoreDraftRef.current = null;
    }
  }, [controller.state, controller.error, controller.appliedCount]);

  useEffect(() => {
    if (controller.state === "done" && controller.lastDoneApplied > 0) {
      const ids = [...new Set(appliedElementsRef.current)];
      setHighlightIds(ids);
      appliedElementsRef.current = [];
      restoreDraftRef.current = null;
    }
  }, [controller.state, controller.lastDoneApplied]);

  const statusLine = useMemo(() => {
    if (controller.state === "sending") return ASK_COPY.statusSending;
    if (controller.state === "streaming") {
      if (controller.appliedCount > 0) {
        return ASK_COPY.statusApplyingN(controller.appliedCount);
      }
      return ASK_COPY.statusUpdating;
    }
    if (getSaveStatus() === "saving" && controller.state === "idle") {
      return ASK_COPY.statusSaving;
    }
    if (controller.state === "done") {
      if (placedPhotoCount > 0) {
        return ASK_COPY.placedPhotos(placedPhotoCount);
      }
      if (controller.lastDoneApplied === 0) {
        return ASK_COPY.doneNoChange;
      }
    }
    if (controller.state === "asking") return ASK_COPY.askFollowUp;
    return null;
  }, [
    controller.state,
    controller.appliedCount,
    controller.lastDoneApplied,
    getSaveStatus,
    placedPhotoCount,
  ]);

  const runSend = useCallback(
    (request: string, selectionIds: string[]) => {
      appliedElementsRef.current = [];
      void controller.send({
        siteId,
        pageId,
        view,
        selection: selectionIds,
        request,
        attachments: attachments.attachmentPayload,
        previous: controller.buildPrevious(),
        testingOverride,
      });
    },
    [
      attachments.attachmentPayload,
      controller,
      pageId,
      siteId,
      testingOverride,
      view,
    ],
  );

  const sendPlainText = useCallback(
    (text: string, mentionIds: string[] = []) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      if (
        !testingOverride &&
        controller.used !== null &&
        controller.limit !== null &&
        controller.used >= controller.limit
      ) {
        setLimitDismissed(false);
        setLimitOpen(true);
        return;
      }
      captureBeforeDoc();
      setSendFocusId(
        mentionIds.length > 0
          ? mentionIds[0]!
          : selection
            ? selection
            : null,
      );
      setLimitDismissed(false);
      setPlacedPhotoCount(0);
      setMotionQueue([]);
      setComparing(false);
      onCompareCanvas?.({ comparing: false, beforeDoc: null });
      const selectionIds =
        mentionIds.length > 0
          ? mentionIds
          : selection
            ? [selection]
            : [];
      runSend(trimmed, selectionIds);
    },
    [
      controller.limit,
      controller.used,
      runSend,
      selection,
      captureBeforeDoc,
      onCompareCanvas,
      testingOverride,
    ],
  );

  const handleSend = useCallback(() => {
    const { request, selection: mentionIds } = serializeComposer(segments);
    restoreDraftRef.current = segments;
    setSegments(createEmptyComposer());
    sendPlainText(request, mentionIds);
  }, [segments, sendPlainText]);

  const handleStarterPrompt = useCallback(
    (text: string) => {
      const next = segmentsFromPlainText(text);
      restoreDraftRef.current = next;
      setSegments(createEmptyComposer());
      sendPlainText(text);
    },
    [sendPlainText],
  );

  const handleDoneUndo = useCallback(() => {
    if (!canUndoLastGroup) return;
    setUndoPreview(false);
    const flashIds = highlightIds.length ? [...highlightIds] : [];
    if (flashIds.length) setReverseUndoIds(flashIds);
    setComparing(false);
    onCompareCanvas?.({ comparing: false, beforeDoc: null });
    setHighlightIds([]);
    undoLastGroup?.();
    dismissDone();
  }, [
    highlightIds,
    canUndoLastGroup,
    dismissDone,
    onCompareCanvas,
    undoLastGroup,
  ]);

  useEffect(() => {
    onAskActivityChange?.(
      controller.state === "sending" || controller.state === "streaming",
    );
  }, [controller.state, onAskActivityChange]);

  const handleSelectOption = useCallback(
    (option: string) => {
      const previous = controller.buildPrevious();
      if (!previous) return;
      captureBeforeDoc();
      setMotionQueue([]);
      restoreDraftRef.current = null;
      setSegments(createEmptyComposer());
      runSend(option, selection ? [selection] : []);
    },
    [captureBeforeDoc, controller, runSend, selection],
  );

  const handleMotionApply = useCallback(
    async (commands: EditorCommand[]) => {
      await runCommands(commands);
    },
    [runCommands],
  );

  return (
    <>
      <AskHand
        targetRect={handRect}
        reducedMotion={reducedMotion}
        breathing={handBreathing}
      />
      <AskCompletionHighlights
        elementIds={highlightIds}
        previewUndoIds={undoPreview ? highlightIds : []}
        reverseUndoIds={reverseUndoIds}
        reducedMotion={reducedMotion}
      />
      <AskMotionPlayer
        queue={motionQueue}
        onApply={handleMotionApply}
        reducedMotion={reducedMotion}
        onQueueDrained={() => setMotionHandRect(null)}
      />
      {isMobileShell && onMobileIslandExpandedChange ? (
        <AskMobileIsland
          pageId={pageId}
          view={view}
          doc={doc}
          segments={segments}
          onSegmentsChange={setSegments}
          composerRef={composerRef}
          state={controller.state}
          error={controller.error}
          partialMessage={controller.partialMessage}
          statusLine={statusLine}
          question={controller.question}
          askOptions={controller.askOptions}
          onSelectOption={handleSelectOption}
          available={controller.available}
          used={controller.used}
          limit={controller.limit}
          lastDoneApplied={controller.lastDoneApplied}
          showSelectionChip={showSelectionChip}
          selectionLabel={selectionLabel}
          onClearSelection={onClearSelection}
          attachments={attachments.items}
          attachmentError={attachments.bannerErrorMessage}
          onAddFiles={attachments.addFiles}
          onRemoveAttachment={attachments.removeAt}
          onPickLibraryAsset={attachments.addFromLibrary}
          canAddAttachments={attachments.canAdd}
          isUploading={attachments.isUploading}
          onSend={handleSend}
          onStop={controller.stop}
          onUndo={handleDoneUndo}
          canUndo={canUndoLastGroup}
          reducedMotion={reducedMotion}
          testingOverride={testingOverride}
          comparing={comparing}
          canCompare={hasBeforeSnapshot}
          onCompareActive={setCompareActive}
          onDismissDone={dismissDone}
          onDoneCapsuleInteraction={onDoneCapsuleInteraction}
          onUndoHoverChange={setUndoPreview}
          doneDismissMs={4000}
          doneDismissPaused={comparing || doneInteractionActive}
          doneDismissKey={doneDismissScheduleKey}
          onComposerMentionHover={onComposerMentionHover}
          expanded={mobileIslandExpanded}
          onExpandedChange={onMobileIslandExpandedChange}
          tabBarVisible={tabBarVisible}
          blockLabel={blockLabel}
          onStarterPrompt={handleStarterPrompt}
          onPhaseChange={onMobileIslandPhaseChange}
          onKeyboardLiftChange={onMobileAskKeyboardLiftChange}
          onInputFocusedChange={onMobileAskInputFocusedChange}
        />
      ) : (
        <AskBar
          variant={variant}
          pageId={pageId}
          view={view}
          doc={doc}
          segments={segments}
          onSegmentsChange={setSegments}
          composerRef={composerRef}
          state={controller.state}
          error={controller.error}
          partialMessage={controller.partialMessage}
          statusLine={statusLine}
          question={controller.question}
          askOptions={controller.askOptions}
          onSelectOption={handleSelectOption}
          available={controller.available}
          used={controller.used}
          limit={controller.limit}
          lastDoneApplied={controller.lastDoneApplied}
          showSelectionChip={showSelectionChip}
          selectionLabel={selectionLabel}
          onClearSelection={onClearSelection}
          attachments={attachments.items}
          attachmentError={attachments.bannerErrorMessage}
          onAddFiles={attachments.addFiles}
          onRemoveAttachment={attachments.removeAt}
          onPickLibraryAsset={attachments.addFromLibrary}
          canAddAttachments={attachments.canAdd}
          isUploading={attachments.isUploading}
          onSend={handleSend}
          onStop={controller.stop}
          onUndo={handleDoneUndo}
          canUndo={canUndoLastGroup}
          shiftMentionHintActive={shiftMentionHintActive}
          reducedMotion={reducedMotion}
          testingOverride={testingOverride}
          comparing={comparing}
          canCompare={hasBeforeSnapshot}
          onCompareActive={setCompareActive}
          onDismissDone={dismissDone}
          onDoneCapsuleInteraction={onDoneCapsuleInteraction}
          onUndoHoverChange={setUndoPreview}
          doneDismissMs={doneDismissMs}
          doneDismissPaused={comparing || doneInteractionActive}
          doneDismissKey={doneDismissScheduleKey}
          onComposerMentionHover={onComposerMentionHover}
          pinExpanded={pinAskDockExpanded}
        />
      )}
      <AskLimitDialog
        open={
          !limitDismissed &&
          (limitOpen || controller.error === ASK_COPY.limit)
        }
        onClose={() => {
          setLimitOpen(false);
          setLimitDismissed(true);
        }}
        showTestingContinue
        onContinueTesting={() => {
          writeTestingOverride(true);
          setTestingOverride(true);
          setLimitOpen(false);
          setLimitDismissed(true);
          captureBeforeDoc();
          const { request } = serializeComposer(segments);
          const text = request.trim();
          if (!text && !restoreDraftRef.current) return;
          const payload = text
            ? segments
            : (restoreDraftRef.current ?? segments);
          const { request: retryText, selection: ids } =
            serializeComposer(payload);
          if (!retryText.trim()) return;
          setPlacedPhotoCount(0);
          setMotionQueue([]);
          restoreDraftRef.current = payload;
          setSegments(createEmptyComposer());
          void controller.send({
            siteId,
            pageId,
            view,
            selection: ids.length ? ids : selection ? [selection] : [],
            request: retryText,
            attachments: attachments.attachmentPayload,
            previous: controller.buildPrevious(),
            testingOverride: true,
          });
        }}
      />
    </>
  );
}