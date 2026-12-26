import pg from "pg";
import { expect, test } from "@playwright/test";
import { RIVERTON_HOME, RIVERTON_SITE } from "../fixtures/riverton-home";
import { e2eDbUrl } from "./db";

const SAM = "sam@example.com";
const SAM_USER = "5a000000-0000-4000-8000-000000000001";
const FOREIGN_SITE = "5a000000-0000-4000-8000-0000000000ff";

async function signIn(page: import("@playwright/test").Page, email: string) {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

type SseMessage = Record<string, unknown>;

async function readSse(response: import("@playwright/test").APIResponse) {
  const text = await response.text();
  const messages: SseMessage[] = [];
  for (const block of text.split("\n\n")) {
    for (const line of block.split("\n")) {
      if (!line.startsWith("data:")) continue;
      messages.push(JSON.parse(line.slice(5).trim()) as SseMessage);
    }
  }
  return messages;
}

function askBody(
  request: string,
  siteId = RIVERTON_SITE,
  pageId = RIVERTON_HOME,
) {
  return {
    siteId,
    pageId,
    view: "desktop" as const,
    request,
    selection: [],
    attachments: [],
  };
}

test.describe("ask API (stub)", () => {
  test("requires auth and reports usage", async ({ page }) => {
    expect((await page.request.get("/api/ask")).status()).toBe(401);
    expect(
      (
        await page.request.post("/api/ask", { data: askBody("shorter") })
      ).status(),
    ).toBe(401);

    await signIn(page, SAM);
    const usage = (await page.request
      .get("/api/ask")
      .then((r) => r.json())) as {
      limit: number;
      left: number;
      available: boolean;
    };
    expect(usage).toEqual({ limit: 20, left: 20, available: true });
  });

  test("streams actions, ask, failures and isolation", async ({ page }) => {
    await signIn(page, SAM);

    const shorter = await page.request.post("/api/ask", {
      data: askBody("make the intro shorter"),
    });
    expect(shorter.ok()).toBeTruthy();
    const shorterEvents = await readSse(shorter);
    expect(shorterEvents.some((m) => m.t === "action")).toBe(true);
    expect(
      (shorterEvents.find((m) => m.t === "done") as { left: number }).left,
    ).toBe(19);

    const which = await page.request.post("/api/ask", {
      data: askBody("which"),
    });
    const whichEvents = await readSse(which);
    expect(whichEvents.some((m) => m.t === "ask")).toBe(true);
    expect(
      (whichEvents.find((m) => m.t === "done") as { left: number }).left,
    ).toBe(19);

    const fail = await page.request.post("/api/ask", { data: askBody("fail") });
    const failEvents = await readSse(fail);
    expect(failEvents.some((m) => m.t === "error")).toBe(true);
    expect(
      (failEvents.find((m) => m.t === "done") as { left: number }).left,
    ).toBe(19);

    expect(
      (
        await page.request.post("/api/ask", {
          data: askBody("shorter", FOREIGN_SITE),
        })
      ).status(),
    ).toBe(404);

    const bad = await page.request.post("/api/ask", { data: askBody("bad") });
    const badEvents = await readSse(bad);
    expect(badEvents.filter((m) => m.t === "action")).toHaveLength(1);
  });

  test("enforces the daily limit", async ({ page }) => {
    const db = new pg.Client({ connectionString: e2eDbUrl() });
    await db.connect();
    await db.query(`delete from public.ask_usage where user_id = $1`, [
      SAM_USER,
    ]);
    await db.end();

    await signIn(page, SAM);
    for (let i = 0; i < 20; i += 1) {
      const res = await page.request.post("/api/ask", {
        data: askBody("shorter"),
      });
      if (!res.ok()) {
        throw new Error(
          `take ${i + 1} failed: status ${res.status()} ${await res.text()}`,
        );
      }
    }
    const limited = await page.request.post("/api/ask", {
      data: askBody("shorter"),
    });
    expect(limited.status()).toBe(429);
    const limitedEvents = await readSse(limited);
    expect(
      limitedEvents.some((m) => m.t === "error" && m.code === "limit"),
    ).toBe(true);
  });

  test("testingOverride bypasses the daily cap when true", async ({ page }) => {
    const db = new pg.Client({ connectionString: e2eDbUrl() });
    await db.connect();
    await db.query(`delete from public.ask_usage where user_id = $1`, [
      SAM_USER,
    ]);
    for (let i = 0; i < 20; i += 1) {
      await db.query(
        `select public.ask_usage_take($1::uuid, $2::int)`,
        [SAM_USER, 20],
      );
    }
    await db.end();

    await signIn(page, SAM);
    const limited = await page.request.post("/api/ask", {
      data: { ...askBody("shorter"), testingOverride: true },
    });
    expect(limited.ok()).toBeTruthy();
    const events = await readSse(limited);
    expect(events.some((m) => m.t === "action")).toBe(true);
  });
});
