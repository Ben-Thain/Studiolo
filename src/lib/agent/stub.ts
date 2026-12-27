import "server-only";

import type { AgentRuntimeContext } from "./types";
import type { GeminiPart } from "./gemini";

export function stubAgentTurn(
  request: string,
  ctx: AgentRuntimeContext,
  priorCalls: string[],
): GeminiPart[] {
  const lower = request.toLowerCase();
  const wantsPublish = /\bpublish\b/.test(lower);
  const wantsReply = /\breply\b/.test(lower);
  const wantsList = /\b(list|sites)\b/.test(lower) && !ctx.siteId;
  const wantsEdit =
    Boolean(ctx.siteId) &&
    !wantsReply &&
    /\b(hour|hours|9.?5|shorter|warmer|copy|edit|change|update|make)\b/.test(
      lower,
    );

  if (wantsEdit && !priorCalls.includes("edit_site") && ctx.siteId) {
    return [
      {
        functionCall: {
          name: "edit_site",
          args: {
            siteId: ctx.siteId,
            instruction: request.slice(0, 500),
          },
        },
      },
    ];
  }

  if (wantsPublish && !priorCalls.includes("publish_site") && ctx.siteId) {
    return [
      {
        functionCall: {
          name: "publish_site",
          args: { siteId: ctx.siteId },
        },
      },
    ];
  }

  if (wantsReply && !priorCalls.includes("list_client_rooms") && ctx.siteId) {
    return [
      {
        functionCall: {
          name: "list_client_rooms",
          args: { siteId: ctx.siteId },
        },
      },
    ];
  }

  if (
    wantsReply &&
    priorCalls.includes("list_client_rooms") &&
    !priorCalls.includes("send_client_reply") &&
    ctx.siteId &&
    ctx.roomId
  ) {
    return [
      {
        functionCall: {
          name: "send_client_reply",
          args: {
            siteId: ctx.siteId,
            linkId: ctx.roomId,
            body: "Hi — thanks for getting in touch. I'll give you a call tomorrow at 10.",
          },
        },
      },
    ];
  }

  if (wantsList && !priorCalls.includes("list_sites")) {
    return [{ functionCall: { name: "list_sites", args: {} } }];
  }

  if (priorCalls.includes("edit_site") && wantsPublish) {
    return [
      {
        text: "Updated the site. Confirm publish when you're ready.",
      },
    ];
  }

  if (priorCalls.length > 0) {
    return [
      {
        text: "Done.",
      },
    ];
  }

  if (/^(hi|hey|hello|yo)\b/.test(lower)) {
    return [
      {
        text: ctx.siteName
          ? `Hey — I can help with ${ctx.siteName}. What do you need?`
          : "Hey — I can list your sites, create a draft, or open one for you.",
      },
    ];
  }

  return [
    {
      text: ctx.siteName
        ? `I can edit ${ctx.siteName}, check clients, or publish when you ask.`
        : "I can list your sites, create a draft, or open a site.",
    },
  ];
}
