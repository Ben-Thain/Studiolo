import { beforeEach, describe, expect, it, vi } from "vitest";
import { NOT_FOUND as DNS_NONE } from "@/lib/domains/dns-lookup";

const adminUpdate = vi.fn().mockResolvedValue({ error: null });
const rowState = vi.hoisted(() => ({ hostname: "apex.example.com" }));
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
  runDomainPostWrite: vi.fn(),
}));

const getProjectDomain = vi.fn();
const getDomainConfig = vi.fn();
const verifyProjectDomain = vi.fn();

vi.mock("@/lib/vercel/domains", () => ({
  getProjectDomain: (...args: unknown[]) => getProjectDomain(...args),
  verifyProjectDomain: (...args: unknown[]) => verifyProjectDomain(...args),
  getDomainConfig: (...args: unknown[]) => getDomainConfig(...args),
}));

function defaultRow(hostname: string) {
  return {
    hostname,
    alias_hostname: `www.${hostname}`,
    status: "pending",
    dns_records: null,
    verification: null,
    misconfigured: true,
    connected_at: null,
  };
}

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: defaultRow(rowState.hostname) }),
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

describe("runDomainCheck status when DNS is empty", () => {
  beforeEach(() => {
    adminUpdate.mockClear();
    lookupApex.mockReset();
    lookupCname.mockReset();
    getProjectDomain.mockReset();
    getDomainConfig.mockReset();
    verifyProjectDomain.mockReset();
    vi.resetModules();
  });

  it("stays pending with no wrongRecords when verified misconfigured and DNS is DNS_NONE", async () => {
    lookupApex.mockResolvedValue(DNS_NONE);
    lookupCname.mockResolvedValue(DNS_NONE);
    getProjectDomain.mockResolvedValue({
      ok: true,
      data: { name: "apex.example.com", verified: true, verification: [] },
    });
    getDomainConfig.mockResolvedValue({
      ok: true,
      data: {
        misconfigured: true,
        recommendedIPv4: [{ rank: 1, value: ["76.76.21.21"] }],
        recommendedCNAME: [{ rank: 1, value: "cname.vercel-dns.com." }],
      },
    });

    const { runDomainCheck } = await import("@/lib/domains/check");
    const result = await runDomainCheck("site-1");
    expect(result).toEqual({
      ok: true,
      status: "pending",
      message: "HTTPS is still being set up.",
    });
    if (result.ok && "wrongRecords" in result) {
      expect(result.wrongRecords?.length ?? 0).toBe(0);
    }
  });

  it("stays pending for unverified TXT when resolver returns DNS_NONE", async () => {
    lookupApex.mockResolvedValue(DNS_NONE);
    lookupCname.mockResolvedValue(DNS_NONE);
    getProjectDomain.mockResolvedValue({
      ok: true,
      data: {
        name: "apex.example.com",
        verified: false,
        verification: [
          {
            type: "TXT",
            domain: "_vercel.apex.example.com",
            value: "vc-domain-verify=test",
          },
        ],
      },
    });
    verifyProjectDomain.mockResolvedValue({
      ok: true,
      data: {
        name: "apex.example.com",
        verified: false,
        verification: [
          {
            type: "TXT",
            domain: "_vercel.apex.example.com",
            value: "vc-domain-verify=test",
          },
        ],
      },
    });
    getDomainConfig.mockResolvedValue({
      ok: true,
      data: {
        misconfigured: true,
        recommendedIPv4: [{ rank: 1, value: ["76.76.21.21"] }],
        recommendedCNAME: [{ rank: 1, value: "cname.vercel-dns.com." }],
      },
    });

    const { runDomainCheck } = await import("@/lib/domains/check");
    const result = await runDomainCheck("site-1");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.status).toBe("pending");
    expect(result.message).toMatch(/Waiting for the TXT record/);
  });

  it("errors with only the A row when apex is wrong and CNAME is DNS_NONE", async () => {
    rowState.hostname = "wrong-dns-demo.com";
    lookupApex.mockResolvedValue("192.0.2.1");
    lookupCname.mockResolvedValue(DNS_NONE);
    getProjectDomain.mockResolvedValue({
      ok: true,
      data: { name: "wrong-dns-demo.com", verified: true, verification: [] },
    });
    getDomainConfig.mockResolvedValue({
      ok: true,
      data: {
        misconfigured: true,
        recommendedIPv4: [{ rank: 1, value: ["76.76.21.21"] }],
        recommendedCNAME: [{ rank: 1, value: "cname.vercel-dns.com." }],
      },
    });

    const { runDomainCheck } = await import("@/lib/domains/check");
    const result = await runDomainCheck("site-1");
    expect(result.ok).toBe(true);
    if (!result.ok || result.status !== "error")
      throw new Error("expected error");
    expect(result.wrongRecords).toEqual([
      {
        type: "A",
        name: "@",
        found: "192.0.2.1",
        shouldBe: "76.76.21.21",
      },
    ]);
  });
});
