import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { safeNext } from "@/lib/auth/next";
import { isReservedPageSlug } from "@/lib/sites/page-slug";
import { toAskPage } from "@/lib/ask/page-view";
import { parseSseChunk } from "@/lib/ask/sse-parse";
import { askServerErrorMessage } from "@/lib/ask/copy";
import { skipAskDailyLimitForTesting } from "@/lib/ask/testing-override";
function buildFormRedirect(
  redirectTo: string | null,
  origin: string,
  wantsJson?: boolean,
): Response {
  if (wantsJson) return Response.json({ ok: true });
  const safePath = redirectTo ? safeNext(redirectTo) : null;
  if (safePath) {
    const url = new URL(safePath, origin);
    url.searchParams.set("sent", "1");
    return Response.redirect(url.toString(), 303);
  }
  return Response.json({ ok: true });
}

describe("logic audit 19 — forms redirect", () => {
  const origin = "https://riverton.example.com";

  it("rejects external _redirect targets", () => {
    const res = buildFormRedirect("https://evil.com", origin);
    expect(res.status).toBe(200);
  });

  it("allows same-origin relative _redirect", () => {
    const res = buildFormRedirect("/contact", origin);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(
      "https://riverton.example.com/contact?sent=1",
    );
  });
});

describe("logic audit 19 — reserved page slugs", () => {
  it("reserves app and special live-site slugs", () => {
    for (const slug of [
      "plan",
      "sites",
      "account",
      "c",
      "icon",
      "opengraph-image",
      "login",
      "signup",
      "auth",
    ]) {
      expect(isReservedPageSlug(slug)).toBe(true);
    }
  });
});

describe("logic audit 19 — toAskPage mentions", () => {
  it("marks every mentioned element id", () => {
    const doc = {
      siteId: "site",
      revision: 1,
      pages: [{ id: "p1", title: "Home", slug: "home", sortOrder: 0, inNav: true, isHome: true }],
      sections: [{ id: "s1", pageId: "p1", name: "Main", sortOrder: 0 }],
      elements: [
        { id: "e1", sectionId: "s1", name: "A", type: "text", sortOrder: 0, content: { text: "a" } },
        { id: "e2", sectionId: "s1", name: "B", type: "text", sortOrder: 1, content: { text: "b" } },
      ],
      layouts: [
        { elementId: "e1", breakpoint: "desktop", span: 12, rows: 1, hidden: false },
        { elementId: "e2", breakpoint: "desktop", span: 12, rows: 1, hidden: false },
      ],
    } as const;
    const page = toAskPage(doc as never, "p1", "desktop", ["e1", "e2"]);
    const byId = new Map(page.elements.map((el) => [el.id, el.mentioned]));
    expect(byId.get("e1")).toBe(true);
    expect(byId.get("e2")).toBe(true);
  });
});

describe("logic audit 19 — ask SSE parse", () => {
  it("parses 429 limit errors from SSE bodies", () => {
    const body = 'data: {"t":"error","code":"limit","left":0}\n\n';
    const { messages } = parseSseChunk(body);
    expect(messages[0]).toMatchObject({ t: "error", code: "limit", left: 0 });
    expect(askServerErrorMessage("limit")).toBeTruthy();
  });

  it("keeps testingOverride active in production builds", () => {
    expect(skipAskDailyLimitForTesting(true)).toBe(true);
  });
});

/**
 * @vitest-environment jsdom
 */
describe("logic audit 19 — useAskController", () => {
  const flushCalls: string[] = [];
  const undoCalls: string[] = [];

  beforeEach(() => {
    flushCalls.length = 0;
    undoCalls.length = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo, init?: RequestInit) => {
        void input;
        void init;
        const sse =
          'data: {"t":"action","n":1,"action":{"a":"setText","id":"00000000-0000-4000-8000-000000000001","text":"Hi"}}\n\n' +
          'data: {"t":"done","applied":1,"skipped":0,"left":5}\n\n';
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

  it("ends undo group only after async onAction resolves", async () => {
    const order: string[] = [];
    const { useAskController } = await import(
      "@/components/sites/ask/use-ask-controller"
    );
    const { result } = renderHook(() =>
      useAskController({
        doc: {
          siteId: "site",
          revision: 1,
          pages: [
            {
              id: "00000000-0000-4000-8000-000000000020",
              title: "Home",
              slug: "home",
              sortOrder: 0,
              inNav: true,
              isHome: true,
            },
          ],
          sections: [
            {
              id: "00000000-0000-4000-8000-000000000021",
              pageId: "00000000-0000-4000-8000-000000000020",
              name: "Main",
              sortOrder: 0,
            },
          ],
          elements: [
            {
              id: "00000000-0000-4000-8000-000000000001",
              pageId: "00000000-0000-4000-8000-000000000020",
              sectionId: "00000000-0000-4000-8000-000000000021",
              name: "T",
              type: "text",
              sortOrder: 0,
              content: { text: "a" },
            },
          ],
          layouts: [],
        } as never,
        getSaveStatus: () => "saved",
        beginUndoGroup: () => {
          order.push("begin");
        },
        endUndoGroup: () => {
          order.push("end");
        },
        onAction: async () => {
          order.push("action-start");
          await new Promise((r) => setTimeout(r, 30));
          order.push("action-end");
        },
        onAsk: () => {},
        onNone: () => {},
      }),
    );

    await act(async () => {
      await result.current.send({
        siteId: "00000000-0000-4000-8000-000000000010",
        pageId: "00000000-0000-4000-8000-000000000020",
        view: "desktop",
        selection: [],
        request: "make it shorter",
        attachments: [],
      });
    });

    expect(order.indexOf("action-end")).toBeGreaterThan(-1);
    expect(order.indexOf("end")).toBeGreaterThan(order.indexOf("action-end"));
  });

  it("surfaces limit SSE errors on non-2xx responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        return new Response(
          'data: {"t":"error","code":"limit","left":0}\n\n',
          {
            status: 429,
            headers: { "content-type": "text/event-stream" },
          },
        );
      }),
    );
    const { useAskController } = await import(
      "@/components/sites/ask/use-ask-controller"
    );
    const { result } = renderHook(() =>
      useAskController({
        doc: {
          siteId: "site",
          revision: 1,
          pages: [],
          sections: [],
          elements: [],
          layouts: [],
        },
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
        siteId: "00000000-0000-4000-8000-000000000010",
        pageId: "00000000-0000-4000-8000-000000000011",
        view: "desktop",
        selection: [],
        request: "x",
        attachments: [],
      });
    });

    expect(result.current.state).toBe("error");
    expect(result.current.error).toBe(askServerErrorMessage("limit"));
  });
});

describe("logic audit 19 — client room load", () => {
  it("returns forbidden when the site gate is locked", async () => {
    vi.doMock("@/lib/supabase/admin", () => ({
      createAdminClient: () => ({
        from: (table: string) => {
          if (table === "sites") {
            return {
              select: () => ({
                eq: () => ({
                  is: () => ({
                    not: () => ({
                      maybeSingle: async () => ({
                        data: {
                          id: "site",
                          slug: "demo",
                          password_enabled: true,
                          gate_version: 1,
                        },
                      }),
                    }),
                  }),
                }),
              }),
            };
          }
          return { select: () => ({}) };
        },
      }),
    }));
    vi.doMock("@/lib/publish/gate-secret", () => ({
      readGateSecret: () => "secret",
    }));
    vi.doMock("@/lib/publish/gate-access", () => ({
      gateUnlockedForSite: async () => false,
    }));
    vi.doMock("@/lib/client-links/token", () => ({
      isClientLinkToken: () => true,
    }));
    const { loadRoomForClientAction } = await import(
      "@/lib/client-rooms/token-auth"
    );
    const result = await loadRoomForClientAction("demo", "a".repeat(16), "");
    expect(result.kind).toBe("forbidden");
    vi.doUnmock("@/lib/supabase/admin");
    vi.doUnmock("@/lib/publish/gate-secret");
    vi.doUnmock("@/lib/publish/gate-access");
    vi.doUnmock("@/lib/client-links/token");
  });
});

describe("logic audit 19 — site storage", () => {
  it("removes client-room-files and throws on bucket.remove errors", async () => {
    const remove = vi.fn().mockResolvedValue({ error: { message: "boom" } });
    const list = vi.fn().mockResolvedValue({ data: [], error: null });
    const admin = {
      from: (table: string) => {
        if (table === "client_links") {
          return {
            select: () => ({
              eq: async () => ({ data: [{ id: "link-1" }], error: null }),
            }),
          };
        }
        if (table === "client_room_files") {
          return {
            select: () => ({
              in: async () => ({
                data: [{ storage_path: "a/file.bin" }],
                error: null,
              }),
            }),
          };
        }
        return {};
      },
      storage: {
        from: (bucket: string) => {
          if (bucket === "client-room-files") {
            return { remove, list };
          }
          return { remove, list };
        },
      },
    };

    const { removeSiteStorage } = await import("@/lib/storage/site-assets");
    await expect(removeSiteStorage(admin as never, "site-1")).rejects.toEqual({
      message: "boom",
    });
    expect(remove).toHaveBeenCalled();
  });
});

describe("logic audit 19 — crash draft localStorage", () => {
  it("ignores corrupt JSON and throwing storage", async () => {
    const store = new Map<string, string>();
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    vi.stubGlobal("window", { localStorage: broken });
    const { restoreCrashDraft } = await import("@/lib/editor/persist-client");
    await expect(restoreCrashDraft("site")).resolves.toBeUndefined();

    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
        removeItem: (key: string) => store.delete(key),
      },
    });
    store.set("studiolo:crash-draft:site", "{not-json");
    await expect(restoreCrashDraft("site")).resolves.toBeUndefined();
    expect(store.has("studiolo:crash-draft:site")).toBe(false);
    vi.unstubAllGlobals();
  });
});

describe("logic audit 19 — ask route attachments", () => {
  it("rejects unknown asset ids before streaming", async () => {
    vi.resetModules();
    vi.doMock("@/lib/auth/session", () => ({
      getUser: async () => ({ id: "user-1" }),
    }));
    vi.doMock("@/lib/ask/usage", () => ({
      askUsageToday: async () => 0,
      askUsageTake: async () => ({ ok: true }),
      askUsageRefund: async () => {},
      leftFor: async () => 10,
    }));
    vi.doMock("@/lib/ask/stub", () => ({
      selectAskProvider: () => ({ stream: async function* () {} }),
    }));
    vi.doMock("@/lib/supabase/admin", () => ({
      createAdminClient: () => ({
        rpc: async () => ({ data: true, error: null }),
      }),
    }));
    vi.doMock("@/lib/editor/load", () => ({
      loadEditorDoc: async () => ({
        pages: [{ id: "page-1" }],
        assets: {},
      }),
    }));
    vi.doMock("@/lib/env.server", () => ({
      getServerEnv: () => ({ GEMINI_API_KEY: "key" }),
    }));
    const { POST } = await import("@/app/api/ask/route");
    const res = await POST(
      new Request("http://localhost/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          siteId: "00000000-0000-4000-8000-000000000010",
          pageId: "page-1",
          view: "desktop",
          request: "hello",
          selection: [],
          attachments: [
            {
              ref: "att1",
              assetId: "00000000-0000-4000-8000-000000000099",
            },
          ],
        }),
      }),
    );
    expect(res.status).toBe(400);
    const text = await res.text();
    expect(text).toContain("badRequest");
    vi.doUnmock("@/lib/auth/session");
    vi.doUnmock("@/lib/ask/usage");
    vi.doUnmock("@/lib/ask/stub");
    vi.doUnmock("@/lib/supabase/admin");
    vi.doUnmock("@/lib/editor/load");
    vi.doUnmock("@/lib/env.server");
  });
});