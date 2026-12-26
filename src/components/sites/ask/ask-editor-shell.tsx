"use client";

import {
  useCallback,
  useMemo,
  useRef,
  useState,
} from "react";
import type { EditorCommand } from "@/editor/command-types";
import type { EditorDoc, SaveStatus } from "@/editor/types";
import type { AskView } from "@/lib/ask/types";
import { ASK_COPY } from "@/lib/ask/copy";
import { AskBar } from "./ask-bar";
import { AskHand, type AskHandTarget } from "./ask-hand";
import { AskLimitDialog } from "./ask-limit-dialog";
import {
  AskMotionPlayer,
  type AskMotionItem,
} from "./ask-motion-player";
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
}: AskEditorShellProps) {
  const [request, setRequest] = useState("");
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
    onAsk: () => {
      // Keep attachments while a clarifying question is open.
    },
    onNone: () => {
      setRequest("");
    },
    onAppliedSummary: () => {
      attachments.clear();
    },
  });

  const statusLine = useMemo(() => {
    if (controller.state === "sending") return ASK_COPY.statusSending;
    if (controller.state === "streaming") {
      if (controller.appliedCount > 0) {
        return ASK_COPY.statusApplyingN(controller.appliedCount);
      }
      return ASK_COPY.statusThinking;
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

  const handleSend = useCallback(() => {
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
    void controller.send({
      siteId,
      pageId,
      view,
      selection,
      request: text,
      attachments: attachments.attachmentPayload,
      previous: controller.buildPrevious(),
      testingOverride,
    });
  }, [
    attachments.attachmentPayload,
    controller,
    pageId,
    request,
    selection,
    siteId,
    testingOverride,
    view,
  ]);

  const handleSelectOption = useCallback(
    (option: string) => {
      setRequest(option);
      const previous = controller.buildPrevious();
      if (!previous) return;
      setMotionQueue([]);
      void controller.send({
        siteId,
        pageId,
        view,
        selection,
        request: option,
        attachments: attachments.attachmentPayload,
        previous,
        testingOverride,
      });
    },
    [
      attachments.attachmentPayload,
      controller,
      pageId,
      selection,
      siteId,
      testingOverride,
      view,
    ],
  );

  const handleMotionApply = useCallback(
    async (commands: EditorCommand[]) => {
      await runCommands(commands);
    },
    [runCommands],
  );

  const showTestingContinue =
    process.env.NODE_ENV !== "production" ||
    process.env.NEXT_PUBLIC_E2E_STACK === "1";

  return (
    <>
      <AskHand
        targetRect={handRect}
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
        request={request}
        onRequestChange={setRequest}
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
        showTestingContinue={showTestingContinue}
        onContinueTesting={() => {
          writeTestingOverride(true);
          setTestingOverride(true);
          const text = request.trim();
          if (!text) return;
          setPlacedPhotoCount(0);
          setMotionQueue([]);
          void controller.send({
            siteId,
            pageId,
            view,
            selection,
            request: text,
            attachments: attachments.attachmentPayload,
            previous: controller.buildPrevious(),
            testingOverride: true,
          });
        }}
      />
    </>
  );
}