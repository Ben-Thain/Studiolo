import { beforeEach, describe, expect, it, vi } from "vitest";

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
    from: () => ({
      select: () => ({
        eq: () => ({
          lte: () => ({
            order: () => ({
              limit: () => ({
                in: async (_col: string, hosts: string[]) => {
                  const rows = [
                    {
                      id: "a",
                      site_id: "site-1",
                      hostname: "other.example.com",
                      attempts: 0,
                    },
                    {
                      id: "b",
                      site_id: "site-2",
                      hostname: "wanted.example.com",
                      attempts: 0,
                    },
                  ];
                  const filtered = rows.filter((row) =>
                    hosts.includes(row.hostname),
                  );
                  return { data: filtered, error: null };
                },
              }),
            }),
          }),
        }),
      }),
      update: () => ({
        eq: async () => ({ error: null }),
      }),
    }),
  }),
}));

describe("processDetachments host filter", () => {
  beforeEach(() => {
    removeProjectDomain.mockReset();
    removeProjectDomain.mockResolvedValue({ ok: true, data: undefined });
    vi.resetModules();
  });

  it("deletes only rows for the given hostnames", async () => {
    const { processDetachments } = await import("@/lib/domains/detach");
    await processDetachments({
      hostnames: ["wanted.example.com"],
      limit: 10,
    });
    expect(removeProjectDomain).toHaveBeenCalledTimes(1);
    expect(removeProjectDomain).toHaveBeenCalledWith("wanted.example.com");
  });
});
