import "server-only";

import { z } from "zod";
import { getUser } from "@/lib/auth/session";
import { agentProviderAvailable, AgentGeminiError } from "@/lib/agent/gemini";
import { runAgentTurn } from "@/lib/agent/run";
import type { AgentChatMessage, AgentUiContext } from "@/lib/agent/types";

export const runtime = "nodejs";
export const maxDuration = 30;
export const dynamic = "force-dynamic";

const bodySchema = z
  .object({
    request: z.string().min(1).max(2000),
    messages: z
      .array(
        z.object({
          role: z.enum(["user", "assistant"]),
          text: z.string().max(4000),
        }),
      )
      .max(24)
      .optional(),
    context: z
      .object({
        route: z.string().max(300),
        siteId: z.string().uuid().optional(),
        siteName: z.string().max(80).optional(),
        pageId: z.string().uuid().optional(),
        roomId: z.string().uuid().optional(),
        roomName: z.string().max(80).optional(),
      })
      .strict(),
    testingOverride: z.boolean().optional(),
  })
  .strict();

export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "auth" }, { status: 401 });
  return Response.json(
    { available: agentProviderAvailable() },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "auth" }, { status: 401 });
  }

  let body: z.infer<typeof bodySchema>;
  try {
    body = bodySchema.parse(await request.json());
  } catch {
    return Response.json({ error: "badRequest" }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (chunk: string) => {
        controller.enqueue(encoder.encode(chunk));
      };
      try {
        await runAgentTurn({
          ctx: {
            userId: user.id,
            testingOverride: body.testingOverride,
            ...(body.context as AgentUiContext),
          },
          messages: (body.messages ?? []) as AgentChatMessage[],
          request: body.request,
          emit,
        });
      } catch (error) {
        const message =
          error instanceof AgentGeminiError
            ? "Bloub couldn't reach the model. Try again in a moment."
            : error instanceof Error && error.message === "provider_unavailable"
              ? "Bloub isn't available right now."
              : "Bloub couldn't reply.";
        if (!(error instanceof AgentGeminiError)) {
          console.error("[agent/route] turn failed", error);
        }
        emit(`data: ${JSON.stringify({ t: "error", message })}\n\n`);
        emit(`data: ${JSON.stringify({ t: "done", mutated: false })}\n\n`);
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store, no-transform",
    },
  });
}
