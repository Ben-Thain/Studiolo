"use client";

import {
  useCallback,
  useEffect,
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
  type ComposerSegment,
} from "@/lib/ask/composer";
import { AskBar } from "./ask-bar";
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
};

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
  const motionEpoch = useRef(0);

  const attachments = useAskAttachments(siteId);

  const handRect = motionHandRect ?? targetRect;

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
      const nextRect = onHandTarget?.(meta.index) ?? targetRect;
      setMotionHandRect(nextRect);
      await runCommands(commands);
      appendMotion({ action, commands: [] });
    },
    [appendMotion, onHandTarget, runCommands, targetRect],
  );

  const controller = useAskController({
    doc,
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

  const handleSend = useCallback(() => {
    const { request, selection: mentionIds } = serializeComposer(segments);
    const text = request.trim();
    if (!text) return;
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
    setLimitDismissed(false);
    setPlacedPhotoCount(0);
    setMotionQueue([]);
    restoreDraftRef.current = segments;
    setSegments(createEmptyComposer());
    const selectionIds =
      mentionIds.length > 0
        ? mentionIds
        : selection
          ? [selection]
          : [];
    runSend(text, selectionIds);
  }, [
    controller.limit,
    controller.used,
    runSend,
    segments,
    selection,
    testingOverride,
  ]);

  const handleSelectOption = useCallback(
    (option: string) => {
      const previous = controller.buildPrevious();
      if (!previous) return;
      setMotionQueue([]);
      restoreDraftRef.current = null;
      setSegments(createEmptyComposer());
      runSend(option, selection ? [selection] : []);
    },
    [controller, runSend, selection],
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
      />
      <AskCompletionHighlights
        elementIds={highlightIds}
        reducedMotion={reducedMotion}
      />
      <AskMotionPlayer
        queue={motionQueue}
        onApply={handleMotionApply}
        reducedMotion={reducedMotion}
        onQueueDrained={() => setMotionHandRect(null)}
      />
      <AskBar
        variant={variant}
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
        onUndo={undoLastGroup}
        canUndo={canUndoLastGroup}
        shiftMentionHintActive={shiftMentionHintActive}
        reducedMotion={reducedMotion}
        testingOverride={testingOverride}
      />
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