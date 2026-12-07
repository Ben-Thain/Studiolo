import { describe, expect, it, vi } from "vitest";

const Resolver = vi.fn(function MockResolver(
  this: { setServers: ReturnType<typeof vi.fn> },
  options: unknown,
) {
  this.setServers = vi.fn();
  (this as { options: unknown }).options = options;
});

vi.mock("node:dns/promises", () => ({ Resolver }));

vi.mock("@/lib/env.server", () => ({
  readServerEnv: () => {
    throw new Error("no env");
  },
}));

describe("live DNS resolver", () => {
  it("constructs Resolver with timeout 3000 and tries 1", async () => {
    const previous = process.env.DOMAINS_DRY_RUN;
    delete process.env.DOMAINS_DRY_RUN;
    vi.resetModules();
    const { createDnsResolver } = await import("@/lib/domains/dns-lookup");
    createDnsResolver();
    expect(Resolver).toHaveBeenCalledWith({ timeout: 3000, tries: 1 });
    process.env.DOMAINS_DRY_RUN = previous;
  });
});