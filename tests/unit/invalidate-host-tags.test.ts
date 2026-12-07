import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const revalidateTag = vi.fn();
const expireTag = vi.fn();

vi.mock("next/cache", () => ({
  revalidateTag,
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@vercel/functions", () => ({
  dangerouslyDeleteByTag: vi.fn(),
  getCache: () => ({ expireTag }),
}));

vi.mock("@/lib/publish/gate-state", () => ({
  forgetGateState: vi.fn(),
}));

vi.mock("@/lib/publish/host-map", () => ({
  forgetHostKeys: vi.fn(),
}));

vi.mock("@/lib/addresses", () => ({
  canonicalAddress: async () => "custom.example.com",
  studioloAddress: (slug: string) => `slug.studiolo.page/${slug}`,
}));

describe("invalidateSiteCaches custom hosts", () => {
  beforeEach(() => {
    revalidateTag.mockClear();
    expireTag.mockClear();
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("expires host tags for connected domain hostname and alias", async () => {
    vi.doMock("@/lib/supabase/admin", () => ({
      createAdminClient: () => ({
        from: (table: string) => {
          const chain = {
            table,
            select: () => chain,
            eq: () => chain,
            maybeSingle: async () => {
              if (table === "sites") {
                return { data: { slug: "riverton-house" } };
              }
              if (table === "domains") {
                return {
                  data: {
                    hostname: "rivertonhouse.example.com",
                    alias_hostname: "www.rivertonhouse.example.com",
                    status: "connected",
                  },
                };
              }
              return { data: null };
            },
            order: () => ({
              limit: async () => ({ data: [] }),
            }),
          };
          return chain;
        },
      }),
    }));

    const { invalidateSiteCaches } = await import("@/lib/sites/hooks");
    await invalidateSiteCaches("site-1");
    expect(revalidateTag).toHaveBeenCalledWith(
      "host:rivertonhouse.example.com",
      {
        expire: 0,
      },
    );
    expect(revalidateTag).toHaveBeenCalledWith(
      "host:www.rivertonhouse.example.com",
      { expire: 0 },
    );
    expect(expireTag).toHaveBeenCalledWith(["host:rivertonhouse.example.com"]);
  });
});
