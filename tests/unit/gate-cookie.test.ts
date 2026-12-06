import { describe, expect, it } from "vitest";
import {
  gateCookieName,
  signGateCookieValue,
  verifyGateCookieValue,
} from "@/lib/publish/gate-cookie";
import { sanitizeGateNext } from "@/lib/publish/gate-next";

const SITE = "5a000000-0000-4000-8000-000000000011";
const SECRET = "unit-test-gate-secret-value-32ch";

describe("gate cookie", () => {
  it("names cookies from the first eight characters of the site id", () => {
    expect(gateCookieName(SITE)).toBe("sl_gate_5a000000");
  });

  it("round-trips a signed cookie when gate version matches", async () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const value = await signGateCookieValue(SITE, 3, exp, SECRET);
    expect(await verifyGateCookieValue(value, SITE, 3, SECRET)).toBe(true);
  });

  it("rejects a tampered signature", async () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const value = await signGateCookieValue(SITE, 3, exp, SECRET);
    const tampered = `${value.slice(0, -1)}x`;
    expect(await verifyGateCookieValue(tampered, SITE, 3, SECRET)).toBe(false);
  });

  it("rejects the wrong gate version and expired cookies", async () => {
    const exp = Math.floor(Date.now() / 1000) + 3600;
    const value = await signGateCookieValue(SITE, 3, exp, SECRET);
    expect(await verifyGateCookieValue(value, SITE, 4, SECRET)).toBe(false);
    const stale = await signGateCookieValue(SITE, 3, 1, SECRET);
    expect(await verifyGateCookieValue(stale, SITE, 3, SECRET, 2)).toBe(false);
  });
});

describe("sanitizeGateNext", () => {
  it("allows relative paths and blocks open redirects", () => {
    expect(sanitizeGateNext("/about")).toBe("/about");
    expect(sanitizeGateNext("//evil.example")).toBe("/");
    expect(sanitizeGateNext("https://evil.example")).toBe("/");
    expect(sanitizeGateNext("/sites")).toBe("/sites");
  });
});
