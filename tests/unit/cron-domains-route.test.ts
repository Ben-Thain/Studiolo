import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const timingSafeEqual = vi.fn();
const detachDomain = vi.fn();
const processDetachments = vi.fn();
const runDomainCheck = vi.fn();

const queryCalls: Array<{ method: string; args: unknown[] }> = [];

function domainsQueryChain() {
  const chain: Record<string, unknown> = {};
  const track =
    (method: string) =>
    (...args: unknown[]) => {
      queryCalls.push({ method, args });
      return chain;
    };
  chain.select = track("select");
  chain.in = track("in");
  chain.is = track("is");
  chain.lt = track("lt");
  chain.order = track("order");
  chain.limit = async (...args: unknown[]) => {
    queryCalls.push({ method: "limit", args });
    return { data: [], error: null };
  };
  return chain;
}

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
      if (table === "domains") return domainsQueryChain();
      return domainsQueryChain();
    },
  }),
}));

describe("GET /api/cron/domains", () => {
  beforeEach(() => {
    queryCalls.length = 0;
    timingSafeEqual.mockReset();
    timingSafeEqual.mockReturnValue(true);
    detachDomain.mockReset();
    processDetachments.mockResolvedValue({ processed: 0, done: 0 });
    runDomainCheck.mockReset();
    vi.resetModules();
  });

  it("uses timingSafeEqual on sha256 digests for a well-formed header", async () => {
    const { GET } = await import("@/app/api/cron/domains/route");
    const token = "test-cron-secret";
    const digest = createHash("sha256").update(token).digest();
    await GET(
      new Request("http://localhost/api/cron/domains", {
        headers: { authorization: `Bearer ${token}` },
      }),
    );
    expect(timingSafeEqual).toHaveBeenCalledWith(digest, digest);
  });

  it("expires stale query uses pending and error with limit 25", async () => {
    const { GET } = await import("@/app/api/cron/domains/route");
    await GET(
      new Request("http://localhost/api/cron/domains", {
        headers: { authorization: "Bearer test-cron-secret" },
      }),
    );
    const statusIn = queryCalls.filter((c) => c.method === "in");
    expect(
      statusIn.some(
        (call) =>
          Array.isArray(call.args[1]) &&
          call.args[1][0] === "pending" &&
          call.args[1][1] === "error",
      ),
    ).toBe(true);
    const limits = queryCalls
      .filter((c) => c.method === "limit")
      .map((c) => c.args[0]);
    expect(limits).toContain(25);
    expect(limits).toContain(20);
  });
});

describe("cron domains auth table", () => {
  beforeEach(() => {
    timingSafeEqual.mockReset();
    timingSafeEqual.mockReturnValue(false);
    processDetachments.mockResolvedValue({ processed: 0, done: 0 });
    vi.resetModules();
  });

  it.each([
    ["no header", new Request("http://localhost/api/cron/domains")],
    [
      "wrong secret",
      new Request("http://localhost/api/cron/domains", {
        headers: { authorization: "Bearer wrong" },
      }),
    ],
    [
      "empty bearer",
      new Request("http://localhost/api/cron/domains", {
        headers: { authorization: "Bearer " },
      }),
    ],
  ])("%s → 401", async (_label, request) => {
    const { GET } = await import("@/app/api/cron/domains/route");
    const res = await GET(request);
    expect(res.status).toBe(401);
  });

  it("right secret → 200", async () => {
    timingSafeEqual.mockReturnValue(true);
    const { GET } = await import("@/app/api/cron/domains/route");
    const res = await GET(
      new Request("http://localhost/api/cron/domains", {
        headers: { authorization: "Bearer test-cron-secret" },
      }),
    );
    expect(res.status).toBe(200);
  });
});
