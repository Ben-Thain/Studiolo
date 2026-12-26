import type { AskAction } from "./schema";
import type { AskErrorCode } from "./types";

export type AskDonePayload = {
  applied: number;
  skipped: number;
  left: number;
};

export function sseData(payload: Record<string, unknown>): string {
  return `data: ${JSON.stringify(payload)}\n\n`;
}

export function sseAction(n: number, action: AskAction): string {
  return sseData({ t: "action", n, action });
}

export function sseAsk(question: string, options: string[]): string {
  return sseData({ t: "ask", question, options });
}

export function sseNone(reason: string): string {
  return sseData({ t: "none", reason });
}

export function sseDone(payload: AskDonePayload): string {
  return sseData({ t: "done", ...payload });
}

export function sseError(code: AskErrorCode, left: number): string {
  return sseData({ t: "error", code, left });
}

export function sseResponse(stream: ReadableStream<Uint8Array>): Response {
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store, no-transform",
      "x-accel-buffering": "no",
      connection: "keep-alive",
    },
  });
}
