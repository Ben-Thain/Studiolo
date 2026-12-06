import { describe, expect, it } from "vitest";
import { normalizeDomainInput } from "@/lib/domains/normalize";

describe("normalizeDomainInput", () => {
  it("normalises HTTPS WWW apex hosts and adds a www alias", () => {
    const result = normalizeDomainInput("HTTPS://WWW.Example.COM/path:443", {
      rootDomain: "studiolo-five.vercel.app",
      appHost: "127.0.0.1:3000",
    });
    expect(result).toEqual({
      ok: true,
      hostname: "example.com",
      alias: "www.example.com",
    });
  });

  it("keeps subdomains without an alias", () => {
    const result = normalizeDomainInput("portfolio.example.co.uk", {
      rootDomain: "studiolo-five.vercel.app",
      appHost: "127.0.0.1:3000",
    });
    expect(result).toEqual({
      ok: true,
      hostname: "portfolio.example.co.uk",
      alias: null,
    });
  });

  it("rejects IPs, vercel.app and app hosts", () => {
    const options = {
      rootDomain: "studiolo-five.vercel.app",
      appHost: "127.0.0.1:3000",
    };
    expect(normalizeDomainInput("1.2.3.4", options)).toEqual({ ok: false });
    expect(normalizeDomainInput("foo.vercel.app", options)).toEqual({
      ok: false,
    });
    expect(normalizeDomainInput("x.studiolo-five.vercel.app", options)).toEqual(
      { ok: false },
    );
    expect(normalizeDomainInput("localhost", options)).toEqual({ ok: false });
  });
});
