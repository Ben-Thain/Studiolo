import "server-only";

import { getServerEnv } from "@/lib/env.server";
import type { AskAction } from "./schema";
import type { AskProvider, AskProviderInput } from "./provider";
import { createGeminiProvider } from "./gemini";

function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("aborted"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new Error("aborted"));
      },
      { once: true },
    );
  });
}

function firstUnlockedText(input: AskProviderInput) {
  return (
    input.page.elements.find((e) => e.type === "text" && !e.locked) ??
    input.page.elements.find((e) => e.type === "text")
  );
}

function firstUnlockedSection(input: AskProviderInput) {
  return input.page.sections.find((s) => !s.locked && s.name !== "Header");
}

function stubActions(input: AskProviderInput): AskAction[] {
  const q = input.request.trim();
  const lower = q.toLowerCase();
  const text = firstUnlockedText(input);
  const section = firstUnlockedSection(input);

  if (input.previous?.request) {
    const pick = input.previous.options?.find(
      (opt) => opt.toLowerCase() === lower,
    );
    if (pick && text) {
      return [
        {
          a: "setText",
          id: text.id,
          text: `Updated for “${pick}”.`,
          why: "Apply your choice",
        },
      ];
    }
  }

  if (/\bfail\b/.test(lower)) {
    throw new Error("stub_provider_fail");
  }

  if (/\bnothing\b/.test(lower)) {
    return [{ a: "none", why: "Nothing to change here." }];
  }

  if (/\bwhich\b/.test(lower)) {
    return [
      {
        a: "ask",
        q: "Where should this go?",
        options: ["Hero", "Intro"],
      } as AskAction,
    ];
  }

  if (/\bshorter\b/.test(lower) && text) {
    return [
      {
        a: "setText",
        id: text.id,
        text: "A shorter line for visitors.",
        why: "Shorten the intro",
      },
    ];
  }

  if (/\bwarmer\b/.test(lower) && text) {
    return [
      {
        a: "setText",
        id: text.id,
        text: "A warmer welcome for visitors.",
        why: "Warm the tone",
      },
      {
        a: "setText",
        id: text.id,
        text: "Glad you stopped by.",
        why: "Add a friendly line",
      },
    ];
  }

  if (/\badd photo\b|\badd these\b/.test(lower) && section) {
    const refs = input.attachments.length
      ? input.attachments.map((_, i) => `att${i + 1}`)
      : ["att1"];
    return refs.map((asset, index) => ({
      a: "addImage" as const,
      section: section.id,
      asset,
      alt: `Attached photo ${index + 1}`,
      why: "Place the photo",
    }));
  }

  if (/\bsection\b/.test(lower) && section && text) {
    return [
      { a: "addSection", name: "Gallery", why: "Add a section" },
      {
        a: "addText",
        section: section.id,
        text: "New section copy",
        why: "Add a line",
      },
    ];
  }

  if (/\bswap\b/.test(lower)) {
    const images = input.page.elements.filter((e) => e.type === "image");
    if (images.length >= 2) {
      return [
        {
          a: "swap",
          id: images[0]!.id,
          with: images[1]!.id,
          why: "Swap the photos",
        },
      ];
    }
  }

  if (/\bbad\b/.test(lower) && text) {
    return [
      { a: "setText", id: "does-not-exist", text: "nope", why: "bad" },
      {
        a: "setText",
        id: text.id,
        text: "Valid after a bad line.",
        why: "Recover",
      },
    ];
  }

  if (text) {
    return [
      {
        a: "setText",
        id: text.id,
        text: (text.text ?? "").trim() || "Updated copy.",
        why: "Stub reply",
      },
    ];
  }
  return [{ a: "none", why: "No safe edit on this page." }];
}

function createStubProvider(): AskProvider {
  return {
    async *stream(input: AskProviderInput) {
      const actions = stubActions(input);
      const slow = /\bslow\b/i.test(input.request);
      for (const action of actions) {
        if (slow) await sleep(700, input.signal);
        yield { text: `${JSON.stringify(action)}\n` };
      }
    },
  };
}

export function selectAskProvider(): AskProvider {
  if (
    process.env.E2E_STACK === "1" &&
    process.env.VERCEL_ENV === "production"
  ) {
    throw new Error("ask_stub_forbidden_in_production");
  }
  if (process.env.E2E_STACK === "1") {
    return createStubProvider();
  }
  if (!getServerEnv().GEMINI_API_KEY) {
    return createStubProvider();
  }
  return createGeminiProvider();
}
