import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@vercel/functions", () => ({
  getCache: () => {
    throw new Error("no runtime cache");
  },
}));

vi.mock("@/lib/publish/middleware-resolve", () => ({
  resolveHostInMiddleware: vi.fn(),
}));

import { resolveHostInMiddleware } from "@/lib/publish/middleware-resolve";
import { resetGateStateCache } from "@/lib/publish/gate-state";
import { resetHostMap, resolveHost } from "@/lib/publish/host-map";

const resolve = vi.mocked(resolveHostInMiddleware);

const site = {
  siteId: "site",
  slug: "north-light",
  passwordEnabled: false,
  gateVersion: 1,
  canonicalHost: null,
};

describe("resolveHost", () => {
  beforeEach(() => {
    resolve.mockReset();
    resetHostMap();
    resetGateStateCache();
  });

  it("reloads gate state on every resolveHost call", async () => {
    resolve.mockResolvedValue(site);
    expect(await resolveHost("north-light")).toEqual(site);
    expect(await resolveHost("north-light")).toEqual(site);
    expect(resolve).toHaveBeenCalledTimes(4);

    resolve.mockResolvedValue(null);
    expect(await resolveHost("missing.example")).toBeNull();
    expect(await resolveHost("missing.example")).toBeNull();
    expect(resolve).toHaveBeenCalledTimes(6);
  });
});
