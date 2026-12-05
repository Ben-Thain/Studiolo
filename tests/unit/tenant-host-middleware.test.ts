import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/publish/middleware-resolve", () => ({
  resolveHostInMiddleware: vi.fn(),
}));

import { resolveHostInMiddleware } from "@/lib/publish/middleware-resolve";
import { blockedOnTenantHost, middleware } from "@/middleware";

const resolve = vi.mocked(resolveHostInMiddleware);

function request(path: string, host: string, pathHeader?: string) {
  const headers = new Headers({ host });
  if (pathHeader) headers.set("x-studiolo-path", pathHeader);
  return new NextRequest(`http://${host}${path}`, { headers });
}

describe("tenant host middleware", () => {
  beforeEach(() => {
    resolve.mockReset();
  });

  it("blocks app routes and non-asset APIs on a tenant host", () => {
    expect(blockedOnTenantHost("/sites")).toBe(true);
    expect(blockedOnTenantHost("/login")).toBe(true);
    expect(blockedOnTenantHost("/auth/callback")).toBe(true);
    expect(blockedOnTenantHost("/api/e2e/restore-site")).toBe(true);
    expect(blockedOnTenantHost("/")).toBe(false);
    expect(blockedOnTenantHost("/api/assets/a/b")).toBe(false);
  });

  it("404s an unknown host and a custom host's app routes", async () => {
    resolve.mockResolvedValue(null);
    const unknown = await middleware(
      request("/login", "evil.example", "/sites/secret"),
    );
    expect(unknown.status).toBe(404);

    resolve.mockResolvedValue({
      siteId: "site",
      slug: "riverton-house",
      passwordEnabled: false,
      gateVersion: 1,
      canonicalHost: "rivertonhouse.example.com",
    });
    const sites = await middleware(
      request("/sites", "rivertonhouse.example.com", "/sites/secret"),
    );
    expect(sites.status).toBe(404);

    const home = await middleware(
      request("/", "rivertonhouse.example.com", "/sites/secret"),
    );
    expect(home.status).toBe(200);
    expect(home.headers.get("x-middleware-rewrite")).toContain(
      "/s/riverton-house",
    );
    expect(home.headers.get("x-studiolo-path")).toBeNull();
  });
});
