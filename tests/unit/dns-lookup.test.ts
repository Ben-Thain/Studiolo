import { describe, expect, it } from "vitest";
import {
  lookupRecords,
  NOT_FOUND,
  type DnsResolver,
} from "@/lib/domains/dns-lookup";

const fixed: DnsResolver = {
  lookupApex: async (host) =>
    host.includes("wrong-dns-") ? "192.0.2.1" : NOT_FOUND,
  lookupCname: async (host) =>
    host.includes("wrong-dns-") ? "elsewhere.example.net" : NOT_FOUND,
};

describe("lookupRecords", () => {
  it("returns None for clean dry-run hosts", async () => {
    await expect(
      lookupRecords("connect-demo.com", "www.connect-demo.com", {
        resolver: fixed,
      }),
    ).resolves.toEqual({ a: NOT_FOUND, cname: NOT_FOUND });
  });

  it("returns wrong A and CNAME for wrong-dns hosts", async () => {
    await expect(
      lookupRecords("wrong-dns-demo.com", "www.wrong-dns-demo.com", {
        resolver: fixed,
      }),
    ).resolves.toEqual({
      a: "192.0.2.1",
      cname: "elsewhere.example.net",
    });
  });
});
