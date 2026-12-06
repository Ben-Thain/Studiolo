import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

function curlHeaders(host: string, path: string): string {
  return execFileSync(
    "curl",
    [
      "-sI",
      "-H",
      `Host: ${host}`,
      "-H",
      "RSC: 1",
      `http://127.0.0.1:3000${path}`,
    ],
    { encoding: "utf8" },
  );
}

test("tenant RSC preflight keeps the visitor path in the redirect", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const slug = "north-light";

  const pg = await import("pg");
  const { e2eDbUrl } = await import("./db");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  const siteId = (
    await db.query(`select id from public.sites where slug = $1`, [slug])
  ).rows[0]?.id;
  const host = `rsc-${slug}.example`;
  await db.query(
    `insert into public.domains (site_id, hostname, status) values ($1, $2, 'connected') on conflict (hostname) do nothing`,
    [siteId, host],
  );
  try {
    await page.goto("/s/north-light");

    const headers = curlHeaders(host, "/about");
    expect(headers).toMatch(/^HTTP\/\S+ 307/m);
    const location = headers.match(/^location:\s*(.+)$/im)?.[1]?.trim() ?? "";
    expect(location).toContain("/about");
    expect(location).toContain("_rsc");
  } finally {
    await db.query(`delete from public.domains where hostname = $1`, [host]);
    await db.end();
  }
});
