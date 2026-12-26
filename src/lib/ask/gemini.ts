import "server-only";

import { getServerEnv } from "@/lib/env.server";
import { ASK_MODEL } from "./constants";
import type {
  AskProvider,
  AskProviderChunk,
  AskProviderInput,
} from "./provider";

const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${ASK_MODEL}:streamGenerateContent`;

function buildParts(input: AskProviderInput) {
  const userText = [
    "Current page JSON:",
    JSON.stringify(input.page),
    "",
    "User request:",
    input.request.trim(),
  ].join("\n");

  const parts: {
    text?: string;
    inlineData?: { mimeType: string; data: string };
  }[] = [{ text: userText }];

  for (const file of input.attachments) {
    parts.push({
      inlineData: { mimeType: file.mime, data: file.base64 },
    });
  }
  return parts;
}

export function createGeminiProvider(): AskProvider {
  return {
    async *stream(input: AskProviderInput): AsyncIterable<AskProviderChunk> {
      const key = getServerEnv().GEMINI_API_KEY;
      if (!key) throw new Error("provider_unavailable");

      const url = `${ENDPOINT}?alt=sse&key=${encodeURIComponent(key)}`;
      const body = {
        systemInstruction: { parts: [{ text: input.systemPrompt }] },
        contents: [{ role: "user", parts: buildParts(input) }],
        generationConfig: {
          temperature: 0.35,
          maxOutputTokens: 2048,
        },
      };

      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: input.signal,
      });

      if (!response.ok || !response.body) {
        throw new Error("provider_failed");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let split = buffer.indexOf("\n");
        while (split !== -1) {
          const line = buffer.slice(0, split).trim();
          buffer = buffer.slice(split + 1);
          if (line.startsWith("data:")) {
            const payload = line.slice(5).trim();
            if (payload && payload !== "[DONE]") {
              try {
                const json = JSON.parse(payload) as {
                  candidates?: { content?: { parts?: { text?: string }[] } }[];
                };
                const text = json.candidates?.[0]?.content?.parts
                  ?.map((part) => part.text ?? "")
                  .join("");
                if (text) yield { text } satisfies AskProviderChunk;
              } catch {
                // ignore malformed SSE frames
              }
            }
          }
          split = buffer.indexOf("\n");
        }
      }
    },
  };
}
