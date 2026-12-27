import "server-only";

import { randomUUID } from "node:crypto";
import { getAgentTool } from "./registry";
import {
  agentProviderAvailable,
  generateAgentTurn,
  historyToContents,
  type GeminiContent,
  type GeminiPart,
} from "./gemini";
import { buildAgentSystemPrompt } from "./prompt";
import { stubAgentTurn } from "./stub";
import { sealAgentToken } from "./tokens";
import type {
  AgentChatMessage,
  AgentConfirmCard,
  AgentRuntimeContext,
  AgentSseEvent,
  AgentUndoPayload,
} from "./types";

const MAX_ROUNDS = 10;

function sse(event: AgentSseEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

function resolveArgs(
  ctx: AgentRuntimeContext,
  args: Record<string, unknown>,
): Record<string, unknown> {
  const next = { ...args };
  if (!next.siteId && ctx.siteId) next.siteId = ctx.siteId;
  if (!next.linkId && ctx.roomId) next.linkId = ctx.roomId;
  return next;
}

async function modelTurn(
  request: string,
  ctx: AgentRuntimeContext,
  contents: GeminiContent[],
  priorCalls: string[],
): Promise<GeminiPart[]> {
  if (process.env.E2E_STACK === "1" || !agentProviderAvailable()) {
    return stubAgentTurn(request, ctx, priorCalls);
  }
  return generateAgentTurn({
    systemPrompt: buildAgentSystemPrompt(ctx),
    contents,
  });
}

export async function runAgentTurn(args: {
  ctx: AgentRuntimeContext;
  messages: AgentChatMessage[];
  request: string;
  emit: (chunk: string) => void;
}): Promise<void> {
  const contents = historyToContents(args.messages);
  contents.push({ role: "user", parts: [{ text: args.request }] });
  const priorCalls: string[] = [];
  let mutated = false;
  let assistantText = "";
  let lastSummary = "";
  let emittedConfirm = false;

  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const parts = await modelTurn(
      args.request,
      args.ctx,
      contents,
      priorCalls,
    );
    const calls = parts.filter(
      (part): part is Extract<GeminiPart, { functionCall: unknown }> =>
        "functionCall" in part && Boolean(part.functionCall),
    );
    const texts = parts
      .filter((part): part is { text: string } => "text" in part)
      .map((part) => part.text)
      .join("")
      .trim();

    if (calls.length === 0) {
      const reply =
        texts ||
        "Hey — I’m here. Ask me to list sites, edit copy, check clients, or publish.";
      assistantText = reply;
      args.emit(sse({ t: "text", text: reply }));
      break;
    }

    contents.push({ role: "model", parts });
    const responses: GeminiPart[] = [];
    let pendingConfirm = false;

    for (const call of calls) {
      const name = call.functionCall.name;
      const tool = getAgentTool(name);
      priorCalls.push(name);
      if (!tool) {
        responses.push({
          functionResponse: {
            name,
            response: { ok: false, summary: "Unknown tool." },
          },
        });
        continue;
      }

      const rawArgs = resolveArgs(
        args.ctx,
        (call.functionCall.args ?? {}) as Record<string, unknown>,
      );
      const parsed = tool.inputSchema.safeParse(rawArgs);
      if (!parsed.success) {
        responses.push({
          functionResponse: {
            name,
            response: { ok: false, summary: "Invalid arguments." },
          },
        });
        continue;
      }

      args.emit(sse({ t: "tool", name, status: "running" }));

      if (tool.safety === "confirm_required") {
        const built = tool.buildConfirm
          ? await tool.buildConfirm(args.ctx, parsed.data)
          : { ok: false as const, summary: "Can't confirm that action." };
        if (!built.ok) {
          args.emit(
            sse({ t: "tool", name, status: "done", summary: built.summary }),
          );
          responses.push({
            functionResponse: {
              name,
              response: { ok: false, summary: built.summary },
            },
          });
          continue;
        }
        const card: AgentConfirmCard = {
          id: randomUUID(),
          ...built.card,
          token: sealAgentToken("confirm", args.ctx.userId, {
            tool: name,
            args: parsed.data,
          }),
        };
        emittedConfirm = true;
        args.emit(sse({ t: "confirm", card }));
        args.emit(
          sse({
            t: "tool",
            name,
            status: "done",
            summary: "Waiting for confirmation.",
          }),
        );
        responses.push({
          functionResponse: {
            name,
            response: {
              ok: true,
              pendingConfirmation: true,
              summary: built.card.title,
            },
          },
        });
        pendingConfirm = true;
        continue;
      }

      const result = await tool.execute(args.ctx, parsed.data);
      if (result.usedEditLimit) {
        args.emit(sse({ t: "limit" }));
      }
      lastSummary = result.summary;
      args.emit(
        sse({
          t: "tool",
          name,
          status: "done",
          summary: result.summary,
        }),
      );
      if (result.ok && tool.safety === "reversible_write") mutated = true;
      if (result.undo) {
        args.emit(
          sse({
            t: "undo",
            token: sealAgentToken("undo", args.ctx.userId, result.undo),
            label: result.undoLabel ?? "Undo",
          }),
        );
      }
      if (result.navigateTo) {
        args.emit(sse({ t: "navigate", href: result.navigateTo }));
        mutated = true;
      }
      responses.push({
        functionResponse: {
          name,
          response: {
            ok: result.ok,
            summary: result.summary,
            data: result.data ?? null,
          },
        },
      });
    }

    contents.push({ role: "user", parts: responses });
    if (pendingConfirm && texts) {
      assistantText = texts;
      args.emit(sse({ t: "text", text: texts }));
    }
    if (pendingConfirm) break;
  }

  if (!assistantText && lastSummary && !emittedConfirm) {
    args.emit(sse({ t: "text", text: lastSummary }));
  } else if (!assistantText && priorCalls.length > 0 && !emittedConfirm) {
    args.emit(sse({ t: "text", text: "Done." }));
  }
  args.emit(sse({ t: "done", mutated }));
}

export type { AgentUndoPayload };
