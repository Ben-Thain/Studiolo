import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const timingSafeEqual = vi.fn();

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

vi.mock("@/lib/cron/purge-sites-run", () => ({
  runPurgeSites: vi.fn().mockResolvedValue({ purged: 0, scanned: 0 }),
}));

vi.mock("@/lib/cron/cleanup-run", () => ({
  runStorageCleanup: vi
    .fn()
    .mockResolvedValue({
      rateLimits: 0,
      orphanObjects: 0,
      orphanFolders: 0,
      publishFolders: 0,
    }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({}),
}));

async function expectCronAuth(path: string, importRoute: () => Promise<{ GET: (r: Request) => Promise<Response> }>) {
  const { GET } = await importRoute();
  const res401 = await GET(new Request(`http://localhost${path}`));
  expect(res401.status).toBe(401);
  const wrong = await GET(
    new Request(`http://localhost${path}`, {
      headers: { authorization: "Bearer wrong" },
    }),
  );
  expect(wrong.status).toBe(401);

  timingSafeEqual.mockReturnValue(true);
  const token = "test-cron-secret";
  const digest = createHash("sha256").update(token).digest();
  const res = await GET(
    new Request(`http://localhost${path}`, {
      headers: { authorization: `Bearer ${token}` },
    }),
  );
  expect(timingSafeEqual).toHaveBeenCalledWith(digest, digest);
  expect(res.status).toBe(200);
}

describe("cron purge-sites auth", () => {
  beforeEach(() => {
    timingSafeEqual.mockReset();
    timingSafeEqual.mockReturnValue(false);
    vi.resetModules();
  });

  it("401 without valid bearer; 200 with secret", async () => {
    await expectCronAuth("/api/cron/purge-sites", () =>
      import("@/app/api/cron/purge-sites/route"),
    );
  });
});

describe("cron cleanup auth", () => {
  beforeEach(() => {
    timingSafeEqual.mockReset();
    timingSafeEqual.mockReturnValue(false);
    vi.resetModules();
  });

  it("401 without valid bearer; 200 with secret", async () => {
    await expectCronAuth("/api/cron/cleanup", () =>
      import("@/app/api/cron/cleanup/route"),
    );
  });
});