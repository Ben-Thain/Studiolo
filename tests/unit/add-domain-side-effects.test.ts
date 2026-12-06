import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/session", () => ({
  requireUser: vi.fn().mockResolvedValue({ id: "user-1" }),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/sites/hooks", () => ({
  invalidateSiteCaches: vi
    .fn()
    .mockRejectedValue(new Error("cdn purge failed")),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

vi.mock("@/lib/vercel/domains", () => ({
  addProjectDomain: vi.fn().mockResolvedValue({
    ok: true,
    data: {
      name: "example.com",
      verified: false,
      verification: [],
    },
  }),
  getDomainConfig: vi.fn().mockResolvedValue({
    ok: true,
    data: {
      misconfigured: true,
      recommendedIPv4: [{ rank: 1, value: ["76.76.21.21"] }],
      recommendedCNAME: [{ rank: 1, value: "cname.vercel-dns.com." }],
    },
  }),
}));

const siteId = "a0000000-0000-4000-8000-000000000099";

describe("addDomain post-write side effects", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("returns ok when invalidateSiteCaches fails after insert", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const adminMock = {
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
      from: vi.fn((table: string) => {
        if (table === "domains") {
          const chain = {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            or: vi.fn().mockReturnThis(),
            in: vi.fn().mockReturnThis(),
            limit: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: null }),
            insert: vi.fn().mockResolvedValue({ error: null }),
          };
          return chain;
        }
        if (table === "domain_detachments") {
          const chain = {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            in: vi.fn().mockResolvedValue({ data: [] }),
            limit: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: null }),
          };
          return chain;
        }
        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn().mockReturnThis(),
          is: vi.fn().mockReturnThis(),
          maybeSingle: vi
            .fn()
            .mockResolvedValue({ data: { id: siteId, slug: "test" } }),
        };
      }),
    };

    vi.doMock("@/lib/supabase/admin", () => ({
      createAdminClient: () => adminMock,
    }));

    const { createClient } = await import("@/lib/supabase/server");
    vi.mocked(createClient).mockResolvedValue({
      from: vi.fn(() => ({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        is: vi.fn().mockReturnThis(),
        maybeSingle: vi
          .fn()
          .mockResolvedValue({ data: { id: siteId, slug: "test" } }),
      })),
    } as never);

    const { addDomain } =
      await import("@/app/(app)/sites/[siteId]/actions/domain");
    await expect(addDomain(siteId, "example.com")).resolves.toEqual({
      ok: true,
      hostname: "example.com",
      records: expect.any(Array),
    });

    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
