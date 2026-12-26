import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import React, { createRef } from "react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook } from "@testing-library/react";
import {
  AskComposerField,
  type AskComposerFieldHandle,
} from "@/components/sites/ask/ask-composer-field";
import { rivertonHomeDoc } from "../fixtures/riverton-home";
import { RIVERTON_HOME, RIVERTON_SITE } from "../fixtures/riverton-home";

vi.mock("@/components/sites/editor-flush", () => ({
  flushEditorSave: vi.fn(async () => {}),
}));

describe("audit 26 — roomUrl P4", () => {
  it("lives in a plain server helper, not the use server actions module", () => {
    const actionsPath = resolve(
      process.cwd(),
      "src/app/(app)/sites/[siteId]/actions/client-rooms.ts",
    );
    const actionsSource = readFileSync(actionsPath, "utf8");
    expect(actionsSource).toContain('"use server"');
    expect(actionsSource).not.toMatch(/export\s+async\s+function\s+roomUrl/);
    expect(actionsSource).toContain("@/lib/client-rooms/room-url");
  });
});

/**
 * @vitest-environment jsdom
 */
describe("audit 26 — insertMention N7", () => {
  it("escapes HTML in mention labels when inserting", () => {
    const ref = createRef<AskComposerFieldHandle>();
    render(
      <AskComposerField
        ref={ref}
        segments={[{ type: "text", value: "" }]}
        onChange={() => {}}
        placeholder="Ask"
        doc={rivertonHomeDoc}
      />,
    );
    ref.current?.insertMention("x", '<img onerror="alert(1)">');
    const el = document.querySelector("[data-mention-id='x']");
    expect(el?.innerHTML).toContain("&lt;img");
    expect(el?.innerHTML).not.toContain("<img");
  });
});

/**
 * @vitest-environment jsdom
 */
describe("audit 26 — attachments P6", () => {
  it("does not resurrect a cleared upload into a new attachment row", async () => {
    const uploads: Array<{
      uploadId: string;
      resolve: () => void;
    }> = [];

    vi.doMock("@/app/(app)/sites/[siteId]/actions/assets", () => ({
      createAssetUpload: vi.fn(async () => ({
        ok: true,
        signedUrl: "https://example.com/up",
        assetId: "asset-1",
      })),
      confirmAssetUpload: vi.fn(async () => ({ ok: true })),
    }));
    vi.doMock("@/lib/images/prepare", () => ({
      prepareImage: vi.fn(async () => ({
        blob: new Blob(["x"]),
        bytes: 10,
      })),
      PHOTO_TOO_LARGE: "too_large",
      UNSUPPORTED_PHOTO: "unsupported",
    }));
    vi.doMock("@/components/sites/ask/ask-upload", () => ({
      uploadWithProgress: vi.fn(
        (_url: string, _blob: Blob, onProgress: (n: number) => void) =>
          new Promise<void>((resolve) => {
            onProgress(50);
            uploads.push({ uploadId: "", resolve });
          }),
      ),
    }));

    const { useAskAttachments } = await import(
      "@/components/sites/ask/use-ask-attachments"
    );
    const file = new File(["a"], "a.jpg", { type: "image/jpeg" });
    const { result } = renderHook(() => useAskAttachments(RIVERTON_SITE));

    await act(async () => {
      void result.current.addFiles([file]);
    });
    const staleId = result.current.items[0]?.uploadId;
    act(() => result.current.clear());

    await act(async () => {
      void result.current.addFiles([file]);
    });
    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0]?.state).toBe("uploading");

    await act(async () => {
      uploads.forEach((row) => row.resolve());
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(
      result.current.items.some((row) => row.uploadId === staleId),
    ).toBe(false);
  });
});

/**
 * @vitest-environment jsdom
 */
describe("audit 26 — controller P7", () => {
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
        const headingId = rivertonHomeDoc.elements.find(
          (item) => item.name === "Heading",
        )!.id;
        const sse = `data: {"t":"action","n":1,"action":{"a":"setText","id":"${headingId}","text":"Hi"}}\n\n`;
        return new Response(sse, {
          status: 200,
          headers: { "content-type": "text/event-stream" },
        });
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("does not set partialConnection when user stops after an applied action", async () => {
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

    let sendPromise: Promise<void> | undefined;
    await act(async () => {
      sendPromise = result.current.send({
        siteId: RIVERTON_SITE,
        pageId: RIVERTON_HOME,
        view: "desktop",
        selection: [],
        request: "test",
        attachments: [],
      });
      await new Promise((r) => setTimeout(r, 40));
      result.current.stop();
    });
    await act(async () => {
      await sendPromise;
    });

    expect(result.current.partialMessage).toBeNull();
  });
});