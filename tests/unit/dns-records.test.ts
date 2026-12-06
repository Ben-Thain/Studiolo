import { describe, expect, it } from "vitest";
import { buildDnsRecords } from "@/lib/domains/dns-records";

const documentedConfig = {
  misconfigured: true,
  recommendedIPv4: [{ rank: 1, value: ["76.76.21.21"] }],
  recommendedCNAME: [{ rank: 1, value: "cname.vercel-dns.com." }],
};

describe("buildDnsRecords", () => {
  it("includes A and www CNAME for an apex host with documented Vercel config shape", () => {
    const rows = buildDnsRecords({
      hostname: "example.com",
      alias: "www.example.com",
      config: documentedConfig,
      verified: true,
    });
    expect(rows).toEqual([
      { type: "A", name: "@", value: "76.76.21.21" },
      { type: "CNAME", name: "www", value: "cname.vercel-dns.com" },
    ]);
  });

  it("includes a CNAME for a subdomain host", () => {
    const rows = buildDnsRecords({
      hostname: "shop.example.com",
      alias: null,
      config: documentedConfig,
      verified: true,
    });
    expect(rows).toEqual([
      { type: "CNAME", name: "shop", value: "cname.vercel-dns.com" },
    ]);
  });

  it("includes TXT verification rows when not verified", () => {
    const rows = buildDnsRecords({
      hostname: "0edpjl-audit.com",
      alias: "www.0edpjl-audit.com",
      config: documentedConfig,
      verified: false,
      verification: [
        {
          type: "TXT",
          domain: "_vercel.0edpjl-audit.com",
          value: "vc-domain-verify=test",
        },
      ],
    });
    expect(rows.some((r) => r.type === "A" && r.value === "76.76.21.21")).toBe(
      true,
    );
    expect(rows.some((r) => r.type === "TXT")).toBe(true);
  });
});
