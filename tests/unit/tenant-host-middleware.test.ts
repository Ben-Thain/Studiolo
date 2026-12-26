import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/publish/middleware-resolve", () => ({
  resolveHostInMiddleware: vi.fn(),
}));

import { resetHostMap } from "@/lib/publish/host-map";
import { resolveHostInMiddleware } from "@/lib/publish/middleware-resolve";
import {
  blockedOnTenantHost,
  liveRequestHeaders,
  middleware,
} from "@/middleware";

const resolve = vi.mocked(resolveHostInMiddleware);

function request(path: string, host: string, pathHeader?: string) {
  const headers = new Headers({ host });
  if (pathHeader) headers.set("x-studiolo-path", pathHeader);
  return new NextRequest(`http://${host}${path}`, { headers });
}

describe("tenant host middleware", () => {
  beforeEach(() => {
    resolve.mockReset();
    resetHostMap();
  });

  it("blocks app routes and non-asset APIs on a tenant host", () => {
    expect(blockedOnTenantHost("/sites")).toBe(true);
    expect(blockedOnTenantHost("/login")).toBe(true);
    expect(blockedOnTenantHost("/auth/callback")).toBe(true);
    expect(blockedOnTenantHost("/api/e2e/restore-site")).toBe(true);
    expect(blockedOnTenantHost("/")).toBe(false);
    expect(blockedOnTenantHost("/api/assets/a/b")).toBe(false);
    expect(blockedOnTenantHost("/api/views")).toBe(false);
    expect(blockedOnTenantHost("/api/forms/submit")).toBe(false);
    expect(blockedOnTenantHost("/api/client-room/abc123/accept")).toBe(false);
    expect(blockedOnTenantHost("/api/ask")).toBe(true);
    expect(blockedOnTenantHost("/api/inbound/rooms")).toBe(true);
  });

  it("404s an unknown host and a custom host's app routes", async () => {
    resolve.mockResolvedValue(null);
    const unknown = await middleware(
      request("/login", "evil.example", "/sites/secret"),
    );
    expect(unknown.headers.get("x-middleware-rewrite")).toContain("/s/__none");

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
    expect(sites.headers.get("x-middleware-rewrite")).toContain("/s/__none");

    const homeRequest = request(
      "/",
      "rivertonhouse.example.com",
      "/sites/secret",
    );
    const home = await middleware(homeRequest);
    expect(home.status).toBe(200);
    expect(home.headers.get("x-middleware-rewrite")).toContain(
      "/s/riverton-house",
    );
    expect(home.headers.get("x-middleware-rewrite")).toContain(
      "studioloTenant=1",
    );
    expect(home.headers.get("x-studiolo-path")).toBeNull();
    const rewritten = liveRequestHeaders(homeRequest, {
      tenant: true,
      basePath: "",
    });
    expect(rewritten.get("x-studiolo-tenant")).toBe("1");
    expect(rewritten.get("x-studiolo-base-path")).toBe("");
    expect(rewritten.get("x-studiolo-path")).toBeNull();
  });

  it("returns a private 307 for RSC redirect flights", async () => {
    const flight = new NextRequest("http://127.0.0.1:3000/s/north-light", {
      headers: { host: "127.0.0.1:3000", RSC: "1" },
    });
    const res = await middleware(flight);
    expect(res.status).toBe(307);
    expect(res.headers.get("cache-control") ?? "").toContain("private");
    expect(res.headers.get("cache-control") ?? "").not.toContain(
      "s-maxage=3600",
    );
    expect(res.headers.get("vercel-cache-tag")).toBeNull();
  });

  it("strips a client-supplied tenant header unless this rewrite sets it", () => {
    const spoofed = request("/about", "atlas.example");
    spoofed.headers.set("x-studiolo-tenant", "1");
    expect(liveRequestHeaders(spoofed).get("x-studiolo-tenant")).toBeNull();
    expect(
      liveRequestHeaders(spoofed, { tenant: true }).get("x-studiolo-tenant"),
    ).toBe("1");
    expect(liveRequestHeaders(spoofed).get("x-studiolo-method")).toBe("GET");
  });
});
