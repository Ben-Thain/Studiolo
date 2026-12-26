import "server-only";

import { z } from "zod";
import { loadEditorDoc } from "@/lib/editor/load";
import { getUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ASK_BURST_LIMIT,
  ASK_BURST_WINDOW_SECONDS,
  ASK_DAILY_LIMIT,
  ASK_MAX_ACTIONS,
  ASK_MAX_BODY_BYTES,
  ASK_MAX_PHOTOS,
  ASK_MAX_REQUEST_CHARS,
  ASK_MODEL,
} from "@/lib/ask/constants";
import { buildDocAssetAliases } from "@/lib/ask/assets";
import { AskJsonlParser } from "@/lib/ask/parse";
import { buildAskSystemPrompt } from "@/lib/ask/system-prompt";
import { selectAskProvider } from "@/lib/ask/stub";
import { prepareAskPhoto } from "@/lib/ask/photos";
import { toAskPage } from "@/lib/ask/page-view";
import {
  sseAction,
  sseAsk,
  sseDone,
  sseError,
  sseNone,
  sseResponse,
} from "@/lib/ask/sse";
import { skipAskDailyLimitForTesting } from "@/lib/ask/testing-override";
import { askUsageRefund, askUsageTake, askUsageToday } from "@/lib/ask/usage";
import { validateParsedAction } from "@/lib/ask/validate";
import type { AskAttachment, AskView } from "@/lib/ask/types";
import { getServerEnv } from "@/lib/env.server";

export const runtime = "nodejs";
export const maxDuration = 30;
export const dynamic = "force-dynamic";

const attachmentSchema = z
  .object({
    ref: z.string().regex(/^att[1-4]$/),
    assetId: z.string().uuid(),
  })
  .strict();

const postSchema = z
  .object({
    siteId: z.string().uuid(),
    pageId: z.string().uuid(),
    view: z.enum(["desktop", "mobile"]),
    request: z.string().min(1).max(ASK_MAX_REQUEST_CHARS),
    selection: z.array(z.string().uuid()).max(3),
    attachments: z.array(attachmentSchema).max(ASK_MAX_PHOTOS),
    previous: z
      .object({
        request: z.string().max(ASK_MAX_REQUEST_CHARS),
        did: z.array(z.string().max(80)).max(8),
        options: z.array(z.string().max(40)).max(3).optional(),
      })
      .strict()
      .optional(),
    testingOverride: z.boolean().optional(),
  })
  .strict();

function providerAvailable(): boolean {
  if (process.env.E2E_STACK === "1") return true;
  try {
    return Boolean(getServerEnv().GEMINI_API_KEY);
  } catch {
    return false;
  }
}

async function leftFor(userId: string) {
  const used = await askUsageToday(userId);
  return Math.max(0, ASK_DAILY_LIMIT - used);
}

function errorResponse(
  status: number,
  code: Parameters<typeof sseError>[0],
  left: number,
) {
  return new Response(sseError(code, left), {
    status,
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-store",
    },
  });
}

export async function GET() {
  const user = await getUser();
  if (!user) {
    return Response.json({ error: "auth" }, { status: 401 });
  }
  const available = providerAvailable();
  let left = ASK_DAILY_LIMIT;
  try {
    left = await leftFor(user.id);
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
  return Response.json(
    { limit: ASK_DAILY_LIMIT, left, available },
    { headers: { "cache-control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const started = Date.now();
  const user = await getUser();
  const leftBefore = user
    ? await leftFor(user.id).catch(() => ASK_DAILY_LIMIT)
    : 0;

  if (!user) {
    return errorResponse(401, "auth", leftBefore);
  }

  const rawBody = await request.arrayBuffer();
  if (rawBody.byteLength > ASK_MAX_BODY_BYTES) {
    return errorResponse(413, "badRequest", leftBefore);
  }

  let body: z.infer<typeof postSchema>;
  try {
    const json = JSON.parse(new TextDecoder().decode(rawBody)) as unknown;
    const parsed = postSchema.safeParse(json);
    if (!parsed.success) {
      return errorResponse(400, "badRequest", leftBefore);
    }
    body = parsed.data;
  } catch {
    return errorResponse(400, "badRequest", leftBefore);
  }

  if (!providerAvailable()) {
    return errorResponse(503, "unavailable", leftBefore);
  }

  const admin = createAdminClient();
  const burstLimit = process.env.E2E_STACK === "1" ? 120 : ASK_BURST_LIMIT;
  const burst = await admin.rpc("rate_limit_hit", {
    b: `ask:burst:${user.id}`,
    window_seconds: ASK_BURST_WINDOW_SECONDS,
    max: burstLimit,
  });
  if (burst.error || burst.data !== true) {
    return errorResponse(429, "burst", leftBefore);
  }

  if (body.attachments.length > ASK_MAX_PHOTOS) {
    return errorResponse(400, "tooManyPhotos", leftBefore);
  }

  let doc;
  try {
    doc = await loadEditorDoc(body.siteId);
  } catch {
    return errorResponse(404, "badRequest", leftBefore);
  }

  const pageExists = doc.pages.some((p) => p.id === body.pageId);
  if (!pageExists) {
    return errorResponse(404, "badRequest", leftBefore);
  }

  const selectionIds = body.selection.slice(0, 3);

  // TODO(pre-launch): remove testingOverride before public launch
  const skipDailyLimit = skipAskDailyLimitForTesting(body.testingOverride);
  // TODO(pre-launch): remove testingOverride before public launch

  let reserved = false;
  try {
    if (!skipDailyLimit) {
      const usage = await askUsageTake(user.id, ASK_DAILY_LIMIT);
      if (!usage.ok) {
        return errorResponse(429, "limit", 0);
      }
      reserved = true;
    }

    const page = toAskPage(
      doc,
      body.pageId,
      body.view as AskView,
      selectionIds,
    );
    const aliases = buildDocAssetAliases(doc, body.pageId);
    const attachmentAssetIds = new Map(
      body.attachments.map((row) => [row.ref, row.assetId]),
    );

    const attachments: AskAttachment[] = [];
    for (const row of body.attachments) {
      const asset = doc.assets?.[row.assetId];
      if (!asset?.path) {
        if (reserved) {
          try {
            await askUsageRefund(user.id);
          } catch {
            // ignore
          }
        }
        return errorResponse(400, "badRequest", leftBefore);
      }
      if (process.env.E2E_STACK === "1") {
        attachments.push({
          alias: row.ref,
          assetId: row.assetId,
          mime: "image/jpeg",
          base64: "",
        });
        continue;
      }
      try {
        const downloaded = await admin.storage
          .from("site-assets")
          .download(asset.path);
        if (downloaded.error || !downloaded.data) {
          throw downloaded.error ?? new Error("download_failed");
        }
        const bytes = new Uint8Array(await downloaded.data.arrayBuffer());
        const prepared = await prepareAskPhoto(bytes, asset.mime ?? null);
        attachments.push({
          alias: row.ref,
          assetId: row.assetId,
          mime: prepared.mime,
          base64: prepared.base64,
        });
      } catch {
        if (reserved) {
          try {
            await askUsageRefund(user.id);
          } catch {
            // ignore
          }
        }
        return errorResponse(400, "badRequest", leftBefore);
      }
    }

    const validateCtx = {
      page,
      view: body.view as AskView,
      aliases,
      attachmentAssetIds,
    };

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let streamClosed = false;
        const send = (chunk: string) => {
          if (streamClosed) return;
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            streamClosed = true;
          }
        };
        let applied = 0;
        let skipped = 0;
        let shouldRefund = false;

        const finish = async (refund: boolean) => {
          if (refund && reserved) {
            try {
              await askUsageRefund(user.id);
            } catch {
              // ignore
            }
          }
          const left = await leftFor(user.id);
          send(sseDone({ applied, skipped, left }));
          const ms = Date.now() - started;
          console.info(
            `ask ok ${ms}ms applied=${applied} skipped=${skipped} model=${ASK_MODEL}`,
          );
          streamClosed = true;
          try {
            controller.close();
          } catch {
            // ignore
          }
        };

        try {
          const provider = selectAskProvider();
          const parser = new AskJsonlParser();
          const systemPrompt = buildAskSystemPrompt();

          for await (const chunk of provider.stream({
            systemPrompt,
            page,
            request: body.request,
            attachments,
            signal: request.signal,
            previous: body.previous
              ? {
                  request: body.previous.request,
                  options: body.previous.options,
                }
              : undefined,
          })) {
            for (const event of parser.push(chunk.text)) {
              if (event.type === "skip") {
                skipped += 1;
                continue;
              }
              const validated = validateParsedAction(event.action, validateCtx);
              if (!validated.ok) {
                skipped += 1;
                continue;
              }
              const action = validated.action;
              if (action.a === "ask") {
                shouldRefund = true;
                send(sseAsk(action.q, action.options ?? ["Yes", "No"]));
                await finish(true);
                return;
              }
              if (action.a === "none") {
                shouldRefund = true;
                send(sseNone(action.why ?? "No change."));
                await finish(true);
                return;
              }
              applied += 1;
              send(sseAction(applied, action));
              if (applied >= ASK_MAX_ACTIONS) {
                await finish(false);
                return;
              }
            }
          }

          for (const event of parser.flush()) {
            if (event.type === "skip") {
              skipped += 1;
              continue;
            }
            const validated = validateParsedAction(event.action, validateCtx);
            if (!validated.ok) {
              skipped += 1;
              continue;
            }
            const action = validated.action;
            if (action.a === "ask") {
              shouldRefund = true;
              send(sseAsk(action.q, action.options ?? ["Yes", "No"]));
              await finish(true);
              return;
            }
            if (action.a === "none") {
              shouldRefund = true;
              send(sseNone(action.why ?? "No change."));
              await finish(true);
              return;
            }
            applied += 1;
            send(sseAction(applied, action));
            if (applied >= ASK_MAX_ACTIONS) break;
          }

          if (applied === 0) {
            shouldRefund = true;
          }
          await finish(shouldRefund);
        } catch {
          const ms = Date.now() - started;
          console.info(
            `ask provider ${ms}ms applied=${applied} skipped=${skipped} model=${ASK_MODEL}`,
          );
          if (applied === 0 && reserved) {
            try {
              await askUsageRefund(user.id);
            } catch {
              // ignore
            }
          }
          const left = await leftFor(user.id);
          send(sseError("provider", left));
          send(
            sseDone({
              applied,
              skipped,
              left,
            }),
          );
          streamClosed = true;
          try {
            controller.close();
          } catch {
            // ignore
          }
        }
      },
    });

    return sseResponse(stream);
  } catch {
    if (reserved) {
      try {
        await askUsageRefund(user.id);
      } catch {
        // ignore
      }
    }
    const leftAfterRefund = await leftFor(user.id);
    return errorResponse(500, "provider", leftAfterRefund);
  }
}
