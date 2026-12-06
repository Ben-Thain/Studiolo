import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dangerouslyDeleteByTag = vi.fn(async () => {});
const invalidateByTag = vi.fn(async () => {});
const expireTag = vi.fn(async () => {});

vi.mock("@vercel/functions", () => ({
  dangerouslyDeleteByTag,
  invalidateByTag,
  getCache: () => ({ expireTag }),
}));

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      const chain = {
        select: () => chain,
        eq: () => chain,
        maybeSingle: async () => {
          if (table === "sites") return { data: { slug: "riverton-house" } };
          if (table === "domains") {
            return {
              data: {
                hostname: "rivertonhouse.example.com",
                alias_hostname: null,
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

vi.mock("@/lib/addresses", () => ({
  canonicalAddress: async () => "http://example.test/slug",
  studioloAddress: (slug: string) => `http://slug.example/${slug}`,
}));

describe("invalidateSiteCaches", () => {
  beforeEach(() => {
    dangerouslyDeleteByTag.mockClear();
    invalidateByTag.mockClear();
    vi.stubEnv("VERCEL", "1");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("deletes CDN tags immediately and never marks stale", async () => {
    const siteId = "5a000000-0000-4000-8000-000000000011";
    const { invalidateSiteCaches } = await import("@/lib/sites/hooks");
    await invalidateSiteCaches(siteId);
    expect(dangerouslyDeleteByTag).toHaveBeenCalledWith(
      [`site:${siteId}`, "site-slug:riverton-house"],
      { revalidationDeadlineSeconds: 0 },
    );
    expect(invalidateByTag).not.toHaveBeenCalled();
  });
});
