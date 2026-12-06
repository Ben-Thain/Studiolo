import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readServerEnv } from "@/lib/env.server";

describe("readServerEnv dry-run guard", () => {
  it("throws when DOMAINS_DRY_RUN is on in production", () => {
    expect(() =>
      readServerEnv({ DOMAINS_DRY_RUN: "1", VERCEL_ENV: "production" }),
    ).toThrow(/DOMAINS_DRY_RUN/);
  });
});

describe("Vercel domains client", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.resetModules();
    process.env.DOMAINS_DRY_RUN = "";
    process.env.VERCEL_TOKEN = "test-token";
    process.env.VERCEL_PROJECT_ID = "prj_test";
    process.env.VERCEL_TEAM_ID = "team_test";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.DOMAINS_DRY_RUN;
    delete process.env.VERCEL_TOKEN;
    delete process.env.VERCEL_PROJECT_ID;
    delete process.env.VERCEL_TEAM_ID;
  });

  async function load() {
    return import("@/lib/vercel/domains");
  }

  it("returns not_configured when env is missing", async () => {
    delete process.env.VERCEL_TOKEN;
    const { addProjectDomain } = await load();
    const result = await addProjectDomain("example.com");
    expect(result).toEqual({ ok: false, code: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("calls add with teamId, bearer and www redirect body", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        name: "www.example.com",
        verified: false,
        verification: [],
      }),
    });
    const { addProjectDomain } = await load();
    await addProjectDomain("www.example.com", {
      redirect: "example.com",
      redirectStatusCode: 308,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://api.vercel.com/v10/projects/prj_test/domains?teamId=team_test",
    );
    expect(init.method).toBe("POST");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer test-token");
    expect(JSON.parse(String(init.body))).toEqual({
      name: "www.example.com",
      redirect: "example.com",
      redirectStatusCode: 308,
    });
  });

  it("maps 409 to in_use", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 409,
      text: async () => "conflict",
    });
    const { addProjectDomain } = await load();
    const result = await addProjectDomain("taken.com");
    expect(result).toEqual({ ok: false, code: "in_use" });
  });

  it("maps 429 to rate_limited", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 429,
      text: async () => "slow down",
    });
    const { addProjectDomain } = await load();
    const result = await addProjectDomain("busy.com");
    expect(result).toEqual({ ok: false, code: "rate_limited" });
  });

  it("maps timeouts to vercel_unavailable", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("Aborted", "AbortError"));
    const { addProjectDomain } = await load();
    const result = await addProjectDomain("slow.com");
    expect(result).toEqual({ ok: false, code: "vercel_unavailable" });
  });

  it("treats DELETE 404 as success", async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 404,
      text: async () => "gone",
    });
    const { removeProjectDomain } = await load();
    const result = await removeProjectDomain("gone.com");
    expect(result).toEqual({ ok: true, data: undefined });
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain("/v9/projects/prj_test/domains/gone.com");
  });
});
