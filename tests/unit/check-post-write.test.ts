import { beforeEach, describe, expect, it, vi } from "vitest";
import { NOT_FOUND } from "@/lib/domains/dns-lookup";

const runDomainPostWrite = vi.fn();
const adminUpdate = vi.fn().mockResolvedValue({ error: null });
const lookupApex = vi.fn();
const lookupCname = vi.fn();

vi.mock("@/lib/domains/dns-lookup", async (importOriginal) => {
  const mod = await importOriginal<typeof import("@/lib/domains/dns-lookup")>();
  return {
    ...mod,
    createDnsResolver: () => ({
      lookupApex,
      lookupCname,
    }),
  };
});

vi.mock("@/lib/domains/post-write", () => ({
  runDomainPostWrite,
}));

const getProjectDomain = vi.fn();
const getDomainConfig = vi.fn();
const verifyProjectDomain = vi.fn();

vi.mock("@/lib/vercel/domains", () => ({
  getProjectDomain: (...args: unknown[]) => getProjectDomain(...args),
  verifyProjectDomain: (...args: unknown[]) => verifyProjectDomain(...args),
  getDomainConfig: (...args: unknown[]) => getDomainConfig(...args),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              hostname: "pending-demo.com",
              alias_hostname: "www.pending-demo.com",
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

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("@vercel/functions", () => ({
  getCache: () => ({ expireTag: vi.fn() }),
}));

describe("runDomainCheck post-write", () => {
  beforeEach(() => {
    runDomainPostWrite.mockClear();
    lookupApex.mockResolvedValue(NOT_FOUND);
    lookupCname.mockResolvedValue(NOT_FOUND);
    getProjectDomain.mockResolvedValue({
      ok: true,
      data: { name: "pending-demo.com", verified: true, verification: [] },
    });
    getDomainConfig.mockResolvedValue({
      ok: true,
      data: {
        misconfigured: true,
        recommendedIPv4: [{ rank: 1, value: ["76.76.21.21"] }],
        recommendedCNAME: [{ rank: 1, value: "cname.vercel-dns.com." }],
      },
    });
    vi.resetModules();
  });

  it("does not purge when two pending checks agree", async () => {
    const { runDomainCheck } = await import("@/lib/domains/check");
    await runDomainCheck("site-1");
    await runDomainCheck("site-1");
    expect(runDomainPostWrite).toHaveBeenCalledTimes(0);
  });

  it("purges once when pending becomes connected", async () => {
    const { runDomainCheck } = await import("@/lib/domains/check");
    await runDomainCheck("site-1");
    getDomainConfig.mockResolvedValue({
      ok: true,
      data: {
        misconfigured: false,
        recommendedIPv4: [{ rank: 1, value: ["76.76.21.21"] }],
        recommendedCNAME: [{ rank: 1, value: "cname.vercel-dns.com." }],
      },
    });
    lookupApex.mockResolvedValue("76.76.21.21");
    lookupCname.mockResolvedValue("cname.vercel-dns.com");
    await runDomainCheck("site-1");
    expect(runDomainPostWrite).toHaveBeenCalledTimes(1);
  });
});
