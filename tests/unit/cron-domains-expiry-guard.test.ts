import { beforeEach, describe, expect, it, vi } from "vitest";

const timingSafeEqual = vi.fn().mockReturnValue(true);
const detachDomain = vi.fn();
const processDetachments = vi.fn().mockResolvedValue({ processed: 0, done: 0 });
const runDomainCheck = vi.fn();

vi.mock("node:crypto", async (importOriginal) => {
  const mod = await importOriginal<typeof import("node:crypto")>();
  return {
    ...mod,
    timingSafeEqual: (...args: unknown[]) => timingSafeEqual(...args),
  };
});

vi.mock("@/lib/env.server", () => ({
  getServerEnv: () => ({ CRON_SECRET: "test-cron-secret" }),
}));

vi.mock("@/lib/domains/detach", () => ({
  detachDomain,
  processDetachments,
}));

vi.mock("@/lib/domains/check", () => ({
  runDomainCheck,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table !== "domains") throw new Error(table);
      let selectCols = "";
      const chain: Record<string, unknown> = {};
      const track =
        (method: string) =>
        (...args: unknown[]) => {
          if (method === "select") selectCols = String(args[0]);
          return chain;
        };
      chain.select = track("select");
      chain.in = track("in");
      chain.is = track("is");
      chain.lt = track("lt");
      chain.order = track("order");
      chain.limit = async () => {
        if (selectCols === "site_id") {
          return { data: [{ site_id: "site-a" }], error: null };
        }
        return { data: [], error: null };
      };
      chain.eq = track("eq");
      chain.maybeSingle = async () => ({
        data: { connected_at: "2024-06-01T00:00:00.000Z" },
        error: null,
      });
      return chain;
    },
  }),
}));

describe("cron domains expiry guard", () => {
  beforeEach(() => {
    detachDomain.mockClear();
    vi.resetModules();
  });

  it("skips detach when connected_at was set after the stale list was read", async () => {
    const { GET } = await import("@/app/api/cron/domains/route");
    const res = await GET(
      new Request("http://localhost/api/cron/domains", {
        headers: { authorization: "Bearer test-cron-secret" },
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { expired?: number };
    expect(body.expired).toBe(0);
    expect(detachDomain).not.toHaveBeenCalled();
  });
});
