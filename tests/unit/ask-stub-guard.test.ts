import { describe, expect, it, vi } from "vitest";

describe("selectAskProvider", () => {
  it("refuses the stub when E2E_STACK is set in production", async () => {
    vi.stubEnv("E2E_STACK", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.resetModules();
    const { selectAskProvider } = await import("@/lib/ask/stub");
    expect(() => selectAskProvider()).toThrow(/forbidden/);
    vi.unstubAllEnvs();
  });
});
