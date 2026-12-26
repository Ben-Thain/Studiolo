import pg from "pg";
import { afterEach, describe, expect, it } from "vitest";
import { ASK_DAILY_LIMIT } from "@/lib/ask/constants";

const USER_A = "a1000000-0000-4000-8000-000000000001";
const USER_B = "a1000000-0000-4000-8000-000000000002";

function pgConfig(): pg.ClientConfig {
  return {
    host: process.env.PGHOST ?? "/var/run/postgresql",
    database: "studiolo_check",
    user: process.env.PGUSER ?? process.env.USER ?? "ubuntu",
  };
}

async function withClient<T>(fn: (client: pg.Client) => Promise<T>) {
  const client = new pg.Client(pgConfig());
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

async function seedUser(client: pg.Client, id: string, email: string) {
  await client.query(
    `insert into auth.users (id, email) values ($1, $2) on conflict (id) do nothing`,
    [id, email],
  );
  await client.query(
    `insert into public.profiles (id, display_name) values ($1, 'Ask') on conflict (id) do nothing`,
    [id],
  );
}

async function clearUsage(client: pg.Client, userId: string) {
  await client.query(`delete from public.ask_usage where user_id = $1`, [
    userId,
  ]);
}

describe("ask_usage RPCs", () => {
  afterEach(async () => {
    await withClient(async (client) => {
      await clearUsage(client, USER_A);
      await clearUsage(client, USER_B);
    });
  });

  it("takes up to the limit, refunds, and parallelises safely", async () => {
    await withClient(async (client) => {
      await seedUser(client, USER_A, "ask-a@example.com");
      await clearUsage(client, USER_A);
      for (let i = 0; i < ASK_DAILY_LIMIT; i += 1) {
        const { rows } = await client.query<{ ok: boolean; n_used: number }>(
          `select * from public.ask_usage_take($1, $2)`,
          [USER_A, ASK_DAILY_LIMIT],
        );
        expect(rows[0]?.ok).toBe(true);
        expect(rows[0]?.n_used).toBe(i + 1);
      }
      const blocked = await client.query<{ ok: boolean; n_used: number }>(
        `select * from public.ask_usage_take($1, $2)`,
        [USER_A, ASK_DAILY_LIMIT],
      );
      expect(blocked.rows[0]?.ok).toBe(false);
      expect(blocked.rows[0]?.n_used).toBe(ASK_DAILY_LIMIT);

      await client.query(`select public.ask_usage_refund($1)`, [USER_A]);
      const afterRefund = await client.query<{ ask_usage_today: number }>(
        `select public.ask_usage_today($1) as ask_usage_today`,
        [USER_A],
      );
      expect(afterRefund.rows[0]?.ask_usage_today).toBe(ASK_DAILY_LIMIT - 1);

      const again = await client.query<{ ok: boolean }>(
        `select * from public.ask_usage_take($1, $2)`,
        [USER_A, ASK_DAILY_LIMIT],
      );
      expect(again.rows[0]?.ok).toBe(true);

      await clearUsage(client, USER_A);
      await client.query(`select public.ask_usage_refund($1)`, [USER_A]);
      const zero = await client.query<{ ask_usage_today: number }>(
        `select public.ask_usage_today($1) as ask_usage_today`,
        [USER_A],
      );
      expect(zero.rows[0]?.ask_usage_today).toBe(0);
    });
  });

  it("keeps two users independent", async () => {
    await withClient(async (client) => {
      await seedUser(client, USER_A, "ask-a@example.com");
      await seedUser(client, USER_B, "ask-b@example.com");
      await clearUsage(client, USER_A);
      await clearUsage(client, USER_B);
      await client.query(`select * from public.ask_usage_take($1, $2)`, [
        USER_A,
        ASK_DAILY_LIMIT,
      ]);
      const bToday = await client.query<{ ask_usage_today: number }>(
        `select public.ask_usage_today($1) as ask_usage_today`,
        [USER_B],
      );
      expect(bToday.rows[0]?.ask_usage_today).toBe(0);
    });
  });

  it("allows at most limit successes under parallel takes", async () => {
    await withClient(async (client) => {
      await seedUser(client, USER_A, "ask-parallel@example.com");
      await clearUsage(client, USER_A);
      const limit = 20;
      const pool = new pg.Pool({ ...pgConfig(), max: 8 });
      try {
        const attempts = await Promise.all(
          Array.from({ length: 30 }, () =>
            pool.query<{ ok: boolean }>(
              `select * from public.ask_usage_take($1, $2)`,
              [USER_A, limit],
            ),
          ),
        );
        const okCount = attempts.filter((r) => r.rows[0]?.ok).length;
        expect(okCount).toBe(limit);
      } finally {
        await pool.end();
      }
      const today = await client.query<{ ask_usage_today: number }>(
        `select public.ask_usage_today($1) as ask_usage_today`,
        [USER_A],
      );
      expect(today.rows[0]?.ask_usage_today).toBe(limit);
    });
  });

  it("denies anon and authenticated roles direct table and function access", async () => {
    await withClient(async (client) => {
      await client.query("set role authenticated");
      await expect(
        client.query(`select * from public.ask_usage limit 1`),
      ).rejects.toThrow();
      await expect(
        client.query(`select * from public.ask_usage_take($1, $2)`, [
          USER_A,
          20,
        ]),
      ).rejects.toThrow();
      await client.query("reset role");
      await client.query("set role anon");
      await expect(
        client.query(`select * from public.ask_usage limit 1`),
      ).rejects.toThrow();
      await client.query("reset role");
    });
  });
});
