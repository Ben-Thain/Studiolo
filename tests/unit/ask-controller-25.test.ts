import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SaveStatus } from "@/editor/types";
import { rivertonHomeDoc } from "../fixtures/riverton-home";
import { RIVERTON_HOME, RIVERTON_SITE } from "../fixtures/riverton-home";

vi.mock("@/components/sites/editor-flush", () => ({
  flushEditorSave: vi.fn(async () => {}),
}));

/**
 * @vitest-environment jsdom
 */
describe("ask 25 — waitForSavedStatus B5", () => {
  it("exits immediately when the signal is already aborted", async () => {
    const { waitForSavedStatus } = await import(
      "@/components/sites/ask/use-ask-controller"
    );
    const controller = new AbortController();
    controller.abort();
    const started = Date.now();
    await waitForSavedStatus(() => "saving", controller.signal, 10_000);
    expect(Date.now() - started).toBeLessThan(150);
  });

  it("stops sleeping when the signal aborts mid-wait", async () => {
    const { waitForSavedStatus } = await import(
      "@/components/sites/ask/use-ask-controller"
    );
    const controller = new AbortController();
    const started = Date.now();
    const wait = waitForSavedStatus(() => "saving", controller.signal, 10_000);
    window.setTimeout(() => controller.abort(), 40);
    await wait;
    expect(Date.now() - started).toBeLessThan(400);
  });
});

/**
 * @vitest-environment jsdom
 */
describe("ask 25 — useAskController N8/N9", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo, init?: RequestInit) => {
        const method =
          init?.method ??
          (typeof input === "object" && "method" in input
            ? input.method
            : "GET");
        if (method === "GET") {
          return new Response(
            JSON.stringify({ limit: 10, left: 10, available: true }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response("", {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("N8 — EOF with no actions becomes connection error", async () => {
    const { useAskController } = await import(
      "@/components/sites/ask/use-ask-controller"
    );
    const doc = rivertonHomeDoc;
    const { result } = renderHook(() =>
      useAskController({
        doc,
        getDoc: () => doc,
        getSaveStatus: () => "saved",
        beginUndoGroup: () => {},
        endUndoGroup: () => {},
        onAction: async () => {},
        onAsk: () => {},
        onNone: () => {},
      }),
    );

    await act(async () => {
      await result.current.send({
        siteId: RIVERTON_SITE,
        pageId: RIVERTON_HOME,
        view: "desktop",
        selection: [],
        request: "test",
        attachments: [],
      });
    });

    expect(result.current.state).toBe("error");
    expect(result.current.error).toBeTruthy();
    expect(result.current.lastDoneApplied).toBe(0);
  });

  it("N8 — EOF after one action surfaces partial idle state", async () => {
    const headingId = rivertonHomeDoc.elements.find(
      (item) => item.name === "Heading",
    )!.id;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo, init?: RequestInit) => {
        const method =
          init?.method ??
          (typeof input === "object" && "method" in input
            ? input.method
            : "GET");
        if (method === "GET") {
          return new Response(
            JSON.stringify({ limit: 10, left: 10, available: true }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        const sse = `data: {"t":"action","n":1,"action":{"a":"setText","id":"${headingId}","text":"Hi"}}\n\n`;
        return new Response(sse, {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        });
      }),
    );

    const { useAskController } = await import(
      "@/components/sites/ask/use-ask-controller"
    );
    const doc = rivertonHomeDoc;
    const { result } = renderHook(() =>
      useAskController({
        doc,
        getDoc: () => doc,
        getSaveStatus: () => "saved",
        beginUndoGroup: () => {},
        endUndoGroup: () => {},
        onAction: async () => {},
        onAsk: () => {},
        onNone: () => {},
      }),
    );

    await act(async () => {
      await result.current.send({
        siteId: RIVERTON_SITE,
        pageId: RIVERTON_HOME,
        view: "desktop",
        selection: [],
        request: "test",
        attachments: [],
      });
    });

    expect(result.current.state).toBe("idle");
    expect(result.current.partialMessage).toBeTruthy();
    expect(result.current.lastDoneApplied).toBe(0);
  });

  it("N9 — done.applied does not set lastDoneApplied without client actions", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo, init?: RequestInit) => {
        const method =
          init?.method ??
          (typeof input === "object" && "method" in input
            ? input.method
            : "GET");
        if (method === "GET") {
          return new Response(
            JSON.stringify({ limit: 10, left: 10, available: true }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        const sse = 'data: {"t":"done","applied":3,"skipped":0,"left":5}\n\n';
        return new Response(sse, {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        });
      }),
    );

    const { useAskController } = await import(
      "@/components/sites/ask/use-ask-controller"
    );
    const doc = rivertonHomeDoc;
    const { result } = renderHook(() =>
      useAskController({
        doc,
        getDoc: () => doc,
        getSaveStatus: () => "saved",
        beginUndoGroup: () => {},
        endUndoGroup: () => {},
        onAction: async () => {},
        onAsk: () => {},
        onNone: () => {},
      }),
    );

    await act(async () => {
      await result.current.send({
        siteId: RIVERTON_SITE,
        pageId: RIVERTON_HOME,
        view: "desktop",
        selection: [],
        request: "test",
        attachments: [],
      });
    });

    expect(result.current.state).toBe("idle");
    expect(result.current.lastDoneApplied).toBe(0);
  });

  it("B5 — abort during save-wait releases send for a follow-up", async () => {
    let saveStatus: SaveStatus = "saving";
    let postCalls = 0;
    const headingId = rivertonHomeDoc.elements.find(
      (item) => item.name === "Heading",
    )!.id;
    const okStream = () => {
      const sse =
        `data: {"t":"action","n":1,"action":{"a":"setText","id":"${headingId}","text":"Hi"}}\n\n` +
        'data: {"t":"done","applied":1,"skipped":0,"left":5}\n\n';
      return new Response(sse, {
        status: 200,
        headers: { "content-type": "text/event-stream" },
      });
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo, init?: RequestInit) => {
        const method =
          init?.method ??
          (typeof input === "object" && "method" in input
            ? input.method
            : "GET");
        if (method === "GET") {
          return new Response(
            JSON.stringify({ limit: 10, left: 10, available: true }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        postCalls += 1;
        return okStream();
      }),
    );

    const { useAskController } = await import(
      "@/components/sites/ask/use-ask-controller"
    );
    const doc = rivertonHomeDoc;
    const { result } = renderHook(() =>
      useAskController({
        doc,
        getDoc: () => doc,
        getSaveStatus: () => saveStatus,
        beginUndoGroup: () => {},
        endUndoGroup: () => {},
        onAction: async () => {},
        onAsk: () => {},
        onNone: () => {},
      }),
    );

    const args = {
      siteId: RIVERTON_SITE,
      pageId: RIVERTON_HOME,
      view: "desktop" as const,
      selection: [] as string[],
      request: "first",
      attachments: [] as { ref: string; assetId: string }[],
    };

    let first: Promise<void> | undefined;
    act(() => {
      first = result.current.send(args);
      result.current.stop();
    });
    await act(async () => {
      await first;
    });
    expect(postCalls).toBe(0);

    saveStatus = "saved";
    await act(async () => {
      await result.current.send({ ...args, request: "second" });
    });
    expect(postCalls).toBe(1);
    expect(result.current.state).toBe("done");
    expect(result.current.lastDoneApplied).toBe(1);
  });
});