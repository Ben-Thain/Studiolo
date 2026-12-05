import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/publish/middleware-resolve", () => ({
  resolveHostInMiddleware: vi.fn(),
}));

import { resetHostMap } from "@/lib/publish/host-map";
import { resolveHostInMiddleware } from "@/lib/publish/middleware-resolve";
import { middleware } from "@/middleware";

const resolve = vi.mocked(resolveHostInMiddleware);

describe("tenant RSC preflight redirect", () => {
  beforeEach(() => {
    resolve.mockReset();
    resetHostMap();
    resolve.mockResolvedValue({
      siteId: "site-id",
      slug: "north-light",
      passwordEnabled: false,
      gateVersion: 1,
      canonicalHost: "atlas.example",
    });
  });

  it("keeps the visitor path without internal rewrite segments", async () => {
    for (const path of ["/", "/about"] as const) {
      const flight = new NextRequest(`http://atlas.example${path}`, {
        headers: { host: "atlas.example", RSC: "1" },
      });
      const res = await middleware(flight);
      expect(res.status).toBe(307);
      const location = res.headers.get("location") ?? "";
      expect(location).not.toContain("/s/");
      expect(location).not.toContain("studioloTenant");
      expect(location).toContain(path === "/" ? "/" : "/about");
      expect(location).toContain("_rsc");
      expect(res.headers.get("cache-control") ?? "").toContain("private");
    }
  });
});
