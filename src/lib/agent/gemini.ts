import "server-only";

import { ASK_MODEL } from "@/lib/ask/constants";
import { getServerEnv } from "@/lib/env.server";
import { listAgentTools } from "./registry";
import { zodToGeminiParameters } from "./schema";
import type { AgentChatMessage } from "./types";

export type GeminiPart =
  | { text: string }
  | { functionCall: { name: string; args?: Record<string, unknown> } }
  | {
      functionResponse: {
        name: string;
        response: Record<string, unknown>;
      };
    };

export type GeminiContent = {
  role: "user" | "model";
  parts: GeminiPart[];
};

export class AgentGeminiError extends Error {
  readonly code = "provider_failed" as const;

  constructor(
    readonly status: number,
    readonly detail: string,
  ) {
    super("provider_failed");
  }
}

function functionDeclarations() {
  return listAgentTools().map((tool) => ({
    name: tool.name,
    description: tool.description,
    parameters: zodToGeminiParameters(tool.inputSchema),
  }));
}

export async function generateAgentTurn(args: {
  systemPrompt: string;
  contents: GeminiContent[];
}): Promise<GeminiPart[]> {
  const key = getServerEnv().GEMINI_API_KEY;
  if (!key) throw new Error("provider_unavailable");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${ASK_MODEL}:generateContent?key=${encodeURIComponent(key)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: args.systemPrompt }] },
      contents: args.contents,
      tools: [{ functionDeclarations: functionDeclarations() }],
      toolConfig: {
        functionCallingConfig: { mode: "AUTO" },
      },
      generationConfig: { temperature: 0.3, maxOutputTokens: 1024 },
    }),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 800);
    console.error(
      `[agent/gemini] generateContent failed status=${response.status} model=${ASK_MODEL} body=${detail}`,
    );
    throw new AgentGeminiError(response.status, detail);
  }
  const json = (await response.json()) as {
    candidates?: { content?: { parts?: GeminiPart[] } }[];
    promptFeedback?: { blockReason?: string };
  };
  if (json.promptFeedback?.blockReason) {
    return [{ text: "I can't help with that. Try something else?" }];
  }
  const parts = json.candidates?.[0]?.content?.parts ?? [];
  if (parts.length === 0) {
    return [{ text: "Hey — what can I help you with?" }];
  }
  return parts;
}

export function historyToContents(messages: AgentChatMessage[]): GeminiContent[] {
  return messages.map((message) => ({
    role: message.role === "assistant" ? "model" : "user",
    parts: [{ text: message.text }],
  }));
}

export function agentProviderAvailable(): boolean {
  if (process.env.E2E_STACK === "1") return true;
  try {
    return Boolean(getServerEnv().GEMINI_API_KEY);
  } catch {
    return false;
  }
}
