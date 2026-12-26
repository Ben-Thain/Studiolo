"use client";

import { useCallback, useRef, useState } from "react";
import { buildDocAssetAliases } from "@/lib/ask/assets";
import { ASK_COPY } from "@/lib/ask/copy";
import { mapAction } from "@/lib/ask/map";
import { toAskPage } from "@/lib/ask/page-view";
import type { AskAction } from "@/lib/ask/schema";
import { validateParsedAction } from "@/lib/ask/validate";
import type { AskErrorCode, AskView } from "@/lib/ask/types";
import type { EditorCommand } from "@/editor/command-types";
import type { EditorDoc } from "@/editor/types";

export type AskControllerState = "idle" | "streaming" | "error";

type RunArgs = {
  siteId: string;
  pageId: string;
  view: AskView;
  selection: string | null;
  request: string;
  photos: Blob[];
  attachments: { alias: string; assetId: string }[];
};

type AskControllerDeps = {
  doc: EditorDoc;
  runCommands: (commands: EditorCommand[]) => void | Promise<void>;
};

function errorMessage(code: AskErrorCode): string {
  switch (code) {
    case "auth":
      return ASK_COPY.auth;
    case "limit":
      return ASK_COPY.limit;
    case "burst":
      return ASK_COPY.burst;
    case "unavailable":
      return ASK_COPY.unavailable;
    case "provider":
      return ASK_COPY.provider;
    case "photoTooLarge":
      return ASK_COPY.photoTooLarge;
    case "tooManyPhotos":
      return ASK_COPY.tooManyPhotos;
    default:
      return ASK_COPY.badRequest;
  }
}

function parseSseChunk(buffer: string): {
  messages: Record<string, unknown>[];
  rest: string;
} {
  const parts = buffer.split("\n\n");
  const rest = parts.pop() ?? "";
  const messages: Record<string, unknown>[] = [];
  for (const part of parts) {
    for (const line of part.split("\n")) {
      if (!line.startsWith("data:")) continue;
      try {
        messages.push(
          JSON.parse(line.slice(5).trim()) as Record<string, unknown>,
        );
      } catch {
        // skip malformed line
      }
    }
  }
  return { messages, rest };
}

export function useAskController(deps: AskControllerDeps) {
  const [state, setState] = useState<AskControllerState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState<string | null>(null);
  const [used, setUsed] = useState<number | null>(null);
  const [limit, setLimit] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState("idle");
  }, []);

  const run = useCallback(
    async (args: RunArgs) => {
      setError(null);
      setQuestion(null);
      setState("streaming");
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch("/api/ask", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            siteId: args.siteId,
            pageId: args.pageId,
            view: args.view,
            request: args.request,
            selection: args.selection ? [args.selection] : [],
            attachments: args.attachments,
          }),
          signal: controller.signal,
        });
        if (!response.ok || !response.body) {
          setState("error");
          setError(ASK_COPY.badRequest);
          return;
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        const actions: AskAction[] = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parsed = parseSseChunk(buffer);
          buffer = parsed.rest;
          for (const msg of parsed.messages) {
            const kind = msg.t;
            if (kind === "error" && typeof msg.code === "string") {
              setState("error");
              setError(errorMessage(msg.code as AskErrorCode));
            }
            if (kind === "ask" && typeof msg.question === "string") {
              setQuestion(msg.question);
            }
            if (kind === "action" && msg.action) {
              actions.push(msg.action as AskAction);
            }
            if (kind === "done") {
              if (
                typeof msg.left === "number" &&
                typeof msg.limit === "number"
              ) {
                setUsed(msg.limit - msg.left);
                setLimit(msg.limit);
              } else if (typeof msg.left === "number") {
                setLimit(20);
                setUsed(20 - (msg.left as number));
              }
              setState("idle");
            }
          }
        }

        if (actions.length) {
          const attachmentAssetIds = new Map(
            args.attachments.map((row) => [row.alias, row.assetId]),
          );
          const page = toAskPage(
            deps.doc,
            args.pageId,
            args.view,
            args.selection ? { elementId: args.selection } : null,
          );
          const aliases = buildDocAssetAliases(deps.doc, args.pageId);
          const mapCtx = {
            page,
            view: args.view,
            aliases,
            attachmentAssetIds,
            doc: deps.doc,
            pageId: args.pageId,
          };
          const commands = actions
            .filter((action) => validateParsedAction(action, mapCtx).ok)
            .flatMap((action) => mapAction(action, mapCtx));
          if (commands.length) {
            await deps.runCommands(commands);
          }
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setState("error");
          setError(ASK_COPY.provider);
        }
      } finally {
        abortRef.current = null;
        setState("idle");
      }
    },
    [deps],
  );

  return {
    state,
    error,
    question,
    used,
    limit,
    run,
    cancel,
  };
}
