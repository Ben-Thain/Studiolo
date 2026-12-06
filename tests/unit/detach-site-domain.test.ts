import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { detachSiteDomain } from "@/lib/sites/hooks";

vi.mock("@/lib/vercel/domains", () => ({
  removeProjectDomain: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));

vi.mock("@vercel/functions", () => ({
  dangerouslyDeleteByTag: vi.fn(),
  getCache: () => ({ expireTag: vi.fn() }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(),
}));

import { removeProjectDomain } from "@/lib/vercel/domains";

const siteId = "a0000000-0000-4000-8000-000000000099";

describe("detachSiteDomain", () => {
  beforeEach(() => {
    vi.mocked(removeProjectDomain).mockResolvedValue({
      ok: false,
      code: "vercel_unavailable",
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs each failed Vercel remove without leaking auth", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await detachSiteDomain(siteId, {
      hostname: "a.com",
      alias_hostname: "www.a.com",
    });

    expect(removeProjectDomain).toHaveBeenCalledTimes(2);
    expect(removeProjectDomain).toHaveBeenNthCalledWith(1, "www.a.com");
    expect(removeProjectDomain).toHaveBeenNthCalledWith(2, "a.com");

    expect(errorSpy).toHaveBeenCalledTimes(2);
    for (const call of errorSpy.mock.calls) {
      expect(call[0]).toBe("[domains] vercel remove failed");
      const payload = call[1] as {
        siteId: string;
        hostname: string;
        code: string;
      };
      expect(payload.code).toBe("vercel_unavailable");
      expect(JSON.stringify(call)).not.toMatch(/Bearer/i);
    }

    errorSpy.mockRestore();
  });
});
