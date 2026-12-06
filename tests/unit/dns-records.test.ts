import { describe, expect, it } from "vitest";
import { buildDnsRecords } from "@/lib/domains/dns-records";

describe("buildDnsRecords", () => {
  it("includes A and www CNAME for an apex host", () => {
    const rows = buildDnsRecords({
      hostname: "0edpjl-audit.com",
      alias: "www.0edpjl-audit.com",
      config: {
        misconfigured: true,
        recommendedIPv4: ["76.76.21.21"],
        recommendedCNAME: [{ value: "cname.vercel-dns.com" }],
      },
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
    expect(rows.some((r) => r.type === "CNAME" && r.name === "www")).toBe(true);
  });
});
