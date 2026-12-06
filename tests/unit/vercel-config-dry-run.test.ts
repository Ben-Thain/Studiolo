import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("vercelConfig when readServerEnv throws", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.resetModules();
    process.env.DOMAINS_DRY_RUN = "";
    delete process.env.VERCEL_TOKEN;
    delete process.env.VERCEL_PROJECT_ID;
    delete process.env.VERCEL_TEAM_ID;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns not_configured without calling fetch", async () => {
    vi.doMock("@/lib/env.server", () => ({
      readServerEnv: () => {
        throw new Error("invalid env");
      },
    }));
    const { addProjectDomain } = await import("@/lib/vercel/domains");
    const result = await addProjectDomain("example.com");
    expect(result).toEqual({ ok: false, code: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
