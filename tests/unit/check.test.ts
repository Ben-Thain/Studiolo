import { beforeEach, describe, expect, it, vi } from "vitest";

const adminUpdate = vi.fn().mockResolvedValue({ error: null });

vi.mock("@/lib/domains/dns-lookup", async (importOriginal) => {
  const mod = await importOriginal<typeof import("@/lib/domains/dns-lookup")>();
  return {
    ...mod,
    createDnsResolver: () => ({
      lookupApex: async () => "76.76.21.21",
      lookupCname: async () => "cname.vercel-dns.com",
    }),
  };
});

vi.mock("@/lib/domains/post-write", () => ({
  runDomainPostWrite: vi.fn(),
}));

vi.mock("@/lib/vercel/domains", () => ({
  getProjectDomain: vi.fn().mockResolvedValue({
    ok: true,
    data: { name: "connect-demo.com", verified: true, verification: [] },
  }),
  verifyProjectDomain: vi.fn(),
  getDomainConfig: vi.fn().mockImplementation(async (name: string) => ({
    ok: true,
    data: {
      misconfigured: !name.includes("connect-"),
      recommendedIPv4: [{ rank: 1, value: ["76.76.21.21"] }],
      recommendedCNAME: [{ rank: 1, value: "cname.vercel-dns.com." }],
    },
  })),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              hostname: "connect-demo.com",
              alias_hostname: null,
              status: "pending",
              dns_records: null,
              verification: null,
              misconfigured: true,
              connected_at: null,
            },
          }),
        }),
      }),
      update: (patch: unknown) => ({
        eq: async () => {
          adminUpdate(patch);
          return { error: null };
        },
      }),
    }),
  }),
}));

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
}));

vi.mock("@vercel/functions", () => ({
  getCache: () => ({ expireTag: vi.fn() }),
}));

describe("runDomainCheck", () => {
  beforeEach(() => {
    adminUpdate.mockClear();
    vi.resetModules();
  });

  it("marks connect-* domains connected when verified and configured", async () => {
    const { runDomainCheck } = await import("@/lib/domains/check");
    const result = await runDomainCheck("site-1");
    expect(result).toEqual({ ok: true, status: "connected" });
    expect(adminUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "connected" }),
    );
  });
});
