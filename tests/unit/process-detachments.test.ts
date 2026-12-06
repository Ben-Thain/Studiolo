import { beforeEach, describe, expect, it, vi } from "vitest";

const updates: Array<Record<string, unknown>> = [];
const removeProjectDomain = vi.fn();

vi.mock("@/lib/vercel/domains", () => ({
  removeProjectDomain,
}));

vi.mock("next/cache", () => ({
  revalidateTag: vi.fn(),
  updateTag: vi.fn(),
}));

vi.mock("@vercel/functions", () => ({
  getCache: () => ({ expireTag: vi.fn() }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table !== "domain_detachments") throw new Error(table);
      return {
        select: () => ({
          eq: () => ({
            lte: () => ({
              order: () => ({
                limit: async () => ({
                  data: [
                    {
                      id: "d1",
                      site_id: "site-1",
                      hostname: "gone.example.com",
                      attempts: 0,
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          }),
        }),
        update: (patch: Record<string, unknown>) => ({
          eq: async () => {
            updates.push(patch);
            return { error: null };
          },
        }),
      };
    },
  }),
}));

describe("processDetachments", () => {
  beforeEach(() => {
    updates.length = 0;
    removeProjectDomain.mockReset();
    removeProjectDomain.mockResolvedValue({ ok: true, data: undefined });
    vi.resetModules();
  });

  it("marks detachments done when Vercel remove succeeds", async () => {
    const { processDetachments } = await import("@/lib/domains/detach");
    const result = await processDetachments({ limit: 1 });
    expect(result).toEqual({ processed: 1, done: 1 });
    expect(updates[0]).toMatchObject({ status: "done" });
    expect(removeProjectDomain).toHaveBeenCalledWith("gone.example.com");
  });
});
