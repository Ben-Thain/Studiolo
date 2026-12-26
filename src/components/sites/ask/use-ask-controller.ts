"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { flushEditorSave } from "../editor-flush";
import { buildDocAssetAliases } from "@/lib/ask/assets";
import { ASK_COPY, askServerErrorMessage } from "@/lib/ask/copy";
import { ASK_DAILY_LIMIT } from "@/lib/ask/constants";
import { mapAction } from "@/lib/ask/map";
import { parseSseChunk } from "@/lib/ask/sse-parse";
import { toAskPage } from "@/lib/ask/page-view";
import type { AskAction } from "@/lib/ask/schema";
import { validateParsedAction } from "@/lib/ask/validate";
import type { AskErrorCode, AskView } from "@/lib/ask/types";
import type { EditorCommand } from "@/editor/command-types";
import type { EditorDoc, SaveStatus } from "@/editor/types";

export type AskControllerState =
  | "idle"
  | "sending"
  | "streaming"
  | "done"
  | "asking"
  | "error";

export type AskPreviousTurn = {
  request: string;
  did: string[];
  options?: string[];
};

type UsageResponse = {
  limit: number;
  left: number;
  available: boolean;
};

type RunArgs = {
  siteId: string;
  pageId: string;
  view: AskView;
  selection: string[];
  request: string;
  attachments: { ref: string; assetId: string }[];
  previous?: AskPreviousTurn;
  testingOverride?: boolean;
};

export type UseAskControllerOptions = {
  /** Live editor doc (may lag one frame behind `getDoc`). */
  doc: EditorDoc;
  getDoc: () => EditorDoc;
  getSaveStatus: () => SaveStatus;
  beginUndoGroup: () => void;
  endUndoGroup: () => void;
  onAction: (
    action: AskAction,
    commands: EditorCommand[],
    meta: { index: number },
  ) => void | Promise<void>;
  onAsk: (question: string, options: string[]) => void;
  onNone: (reason: string) => void;
  onAppliedSummary?: (lines: string[]) => void;
};

function whyLine(action: AskAction): string | null {
  if ("why" in action && typeof action.why === "string" && action.why.trim()) {
    return action.why.trim();
  }
  return null;
}

export async function waitForSavedStatus(
  getSaveStatus: () => SaveStatus,
  signal?: AbortSignal,
  timeoutMs = 12_000,
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (signal?.aborted) return;
    const status = getSaveStatus();
    if (status === "saved") return;
    if (status === "error" || status === "offline") return;
    await new Promise<void>((resolve) => {
      const timer = window.setTimeout(resolve, 80);
      if (!signal) return;
      if (signal.aborted) {
        window.clearTimeout(timer);
        resolve();
        return;
      }
      signal.addEventListener(
        "abort",
        () => {
          window.clearTimeout(timer);
          resolve();
        },
        { once: true },
      );
    });
  }
}

export function useAskController(options: UseAskControllerOptions) {
  const [state, setState] = useState<AskControllerState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [partialMessage, setPartialMessage] = useState<string | null>(null);
  const [question, setQuestion] = useState<string | null>(null);
  const [askOptions, setAskOptions] = useState<string[]>([]);
  const [used, setUsed] = useState<number | null>(null);
  const [limit, setLimit] = useState<number | null>(ASK_DAILY_LIMIT);
  const [available, setAvailable] = useState(true);
  const [appliedCount, setAppliedCount] = useState(0);
  const [lastDoneApplied, setLastDoneApplied] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const sendInFlightRef = useRef(false);
  const groupOpenRef = useRef(false);
  const previousRef = useRef<AskPreviousTurn | null>(null);
  const didRef = useRef<string[]>([]);
  const optionsRef = useRef<UseAskControllerOptions>(options);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  const refreshUsage = useCallback(async () => {
    try {
      const response = await fetch("/api/ask", { cache: "no-store" });
      if (!response.ok) {
        if (response.status === 401) {
          setAvailable(false);
        }
        return;
      }
      const data = (await response.json()) as UsageResponse;
      setLimit(data.limit);
      setUsed(data.limit - data.left);
      setAvailable(data.available);
    } catch {
      setAvailable(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial usage fetch on mount
    void refreshUsage();
  }, [refreshUsage]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (groupOpenRef.current) {
      optionsRef.current.endUndoGroup();
      groupOpenRef.current = false;
    }
    setPartialMessage(null);
    setState("idle");
  }, []);

  const resetTurn = useCallback(() => {
    setState("idle");
    setLastDoneApplied(0);
    setAppliedCount(0);
    setQuestion(null);
    setAskOptions([]);
    setPartialMessage(null);
    setError(null);
    didRef.current = [];
    previousRef.current = null;
  }, []);

  const send = useCallback(
    async (args: RunArgs) => {
      if (sendInFlightRef.current) return;
      sendInFlightRef.current = true;

      setQuestion(null);
      setAskOptions([]);
      setPartialMessage(null);
      setError(null);
      didRef.current = [];
      previousRef.current = null;
      setAppliedCount(0);
      setLastDoneApplied(0);
      setState("sending");

      const controller = new AbortController();
      abortRef.current = controller;

      const attachmentAssetIds = new Map(
        args.attachments.map((row) => [row.ref, row.assetId]),
      );
      const selectionIds = args.selection.slice(0, 3);
      const rebuildMapCtx = () => {
        const currentDoc = optionsRef.current.getDoc();
        return {
          page: toAskPage(currentDoc, args.pageId, args.view, selectionIds),
          view: args.view,
          aliases: buildDocAssetAliases(currentDoc, args.pageId),
          attachmentAssetIds,
          doc: currentDoc,
          pageId: args.pageId,
        };
      };
      let mapCtx = rebuildMapCtx();

      let actionIndex = 0;
      let streamApplied = 0;
      let streamDone = false;
      let streamErrored = false;
      let sawAsk = false;

      const closeUndoGroup = () => {
        if (groupOpenRef.current) {
          optionsRef.current.endUndoGroup();
          groupOpenRef.current = false;
        }
      };

      try {
        await flushEditorSave();
        if (controller.signal.aborted) return;

        await waitForSavedStatus(
          optionsRef.current.getSaveStatus,
          controller.signal,
        );
        if (controller.signal.aborted) return;

        const response = await fetch("/api/ask", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            siteId: args.siteId,
            pageId: args.pageId,
            view: args.view,
            request: args.request,
            selection: args.selection.slice(0, 3),
            attachments: args.attachments,
            previous: args.previous,
            testingOverride: args.testingOverride ? true : undefined,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const contentType = response.headers.get("content-type") ?? "";
          if (contentType.includes("text/event-stream")) {
            const text = await response.text();
            const { messages } = parseSseChunk(`${text}\n\n`);
            for (const msg of messages) {
              if (msg.t === "error" && typeof msg.code === "string") {
                if (typeof msg.left === "number") {
                  setLimit(ASK_DAILY_LIMIT);
                  setUsed(ASK_DAILY_LIMIT - (msg.left as number));
                }
                setError(
                  askServerErrorMessage(msg.code as AskErrorCode),
                );
              }
            }
            if (!messages.some((m) => m.t === "error")) {
              setError(askServerErrorMessage("badRequest"));
            }
          } else {
            setError(askServerErrorMessage("badRequest"));
          }
          setState("error");
          return;
        }
        if (!response.body) {
          setState("error");
          setError(askServerErrorMessage("badRequest"));
          return;
        }

        setState("streaming");
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parsed = parseSseChunk(buffer);
          buffer = parsed.rest;
          for (const msg of parsed.messages) {
            if (controller.signal.aborted) break;
            const kind = msg.t;
            if (kind === "error" && typeof msg.code === "string") {
              streamErrored = true;
              setState("error");
              setError(
                askServerErrorMessage(msg.code as AskErrorCode),
              );
            }
            if (kind === "ask" && typeof msg.question === "string") {
              sawAsk = true;
              const opts = Array.isArray(msg.options)
                ? (msg.options as string[])
                : ["Yes", "No"];
              setQuestion(msg.question);
              setAskOptions(opts);
              previousRef.current = {
                request: args.request,
                did: [...didRef.current],
                options: opts,
              };
              setState("asking");
              optionsRef.current.onAsk(msg.question, opts);
            }
            if (kind === "none" && typeof msg.reason === "string") {
              optionsRef.current.onNone(msg.reason);
              setState("done");
              setLastDoneApplied(0);
            }
            if (kind === "action" && msg.action) {
              if (controller.signal.aborted) break;
              mapCtx = rebuildMapCtx();
              const raw = msg.action as AskAction;
              const validated = validateParsedAction(raw, mapCtx);
              if (!validated.ok) continue;
              const action = validated.action;
              if (action.a === "ask" || action.a === "none") continue;
              if (!groupOpenRef.current) {
                optionsRef.current.beginUndoGroup();
                groupOpenRef.current = true;
              }
              const commands = mapAction(action, mapCtx);
              actionIndex += 1;
              streamApplied += 1;
              setAppliedCount(streamApplied);
              const line = whyLine(action);
              if (line) didRef.current = [...didRef.current, line].slice(-8);
              await optionsRef.current.onAction(action, commands, {
                index: actionIndex,
              });
            }
            if (kind === "done") {
              if (controller.signal.aborted) break;
              streamDone = true;
              const left =
                typeof msg.left === "number"
                  ? (msg.left as number)
                  : undefined;
              const lim =
                typeof msg.limit === "number"
                  ? (msg.limit as number)
                  : ASK_DAILY_LIMIT;
              if (left !== undefined) {
                setLimit(lim);
                setUsed(lim - left);
              }
              setLastDoneApplied(streamApplied);
              if (!streamErrored && !sawAsk) {
                setState(streamApplied > 0 ? "done" : "idle");
              }
              optionsRef.current.onAppliedSummary?.([...didRef.current]);
            }
          }
        }

        if (
          !controller.signal.aborted &&
          !streamDone &&
          !streamErrored &&
          !sawAsk
        ) {
          if (streamApplied === 0) {
            setState("error");
            setError(ASK_COPY.partialConnection);
          } else {
            setPartialMessage(ASK_COPY.partialConnection);
            setLastDoneApplied(0);
            setState("idle");
          }
        } else if (
          !controller.signal.aborted &&
          !streamDone &&
          streamApplied > 0 &&
          !streamErrored
        ) {
          setPartialMessage(ASK_COPY.partialConnection);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          if (process.env.NODE_ENV === "development") {
            console.error("[ask send]", err);
          }
          setState("error");
          setError(askServerErrorMessage("provider"));
          if (streamApplied > 0) {
            setPartialMessage(ASK_COPY.partialConnection);
          }
        } else {
          setState("idle");
        }
      } finally {
        closeUndoGroup();
        abortRef.current = null;
        sendInFlightRef.current = false;
      }
    },
    [],
  );

  const buildPrevious = useCallback((): AskPreviousTurn | undefined => {
    const prev = previousRef.current;
    if (!prev) return undefined;
    return prev;
  }, []);

  return {
    state,
    error,
    partialMessage,
    question,
    askOptions,
    used,
    limit,
    available,
    appliedCount,
    lastDoneApplied,
    refreshUsage,
    send,
    stop,
    buildPrevious,
    resetTurn,
  };
}