import { mkdirSync } from "node:fs";
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

const SAM = "sam@example.com";
const UUID = "[0-9a-f-]{36}";
const RIVERTON = "5a000000-0000-4000-8000-000000000011";
const RIVERTON_HOME = "5a000000-0000-4000-8000-000000000021";
const NORTH_LIGHT = "5a000000-0000-4000-8000-000000000012";
const NORTH_HOME = "5a000000-0000-4000-8000-000000000026";
const MARA = "5a000000-0000-4000-8000-000000000013";
const OUT = "/opt/cursor/artifacts/13";
const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

test.beforeAll(() => {
  mkdirSync(OUT, { recursive: true });
});

async function signInSam(page: Page) {
  const tokenHash = `ok.${Buffer.from(SAM).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

async function visitTotal(page: Page, siteId: string): Promise<number> {
  await page.goto(`/sites/${siteId}/stats`);
  await expect(page.getByRole("heading", { name: "Stats" })).toBeVisible();
  const block = page.locator("div").filter({
    has: page.getByText("Visits", { exact: true }),
  });
  const value = await block.locator("p.tabular").first().textContent();
  return Number(value?.replace(/,/g, "") ?? "0");
}

async function postView(
  request: APIRequestContext,
  siteId: string,
  pageId: string,
  headers: Record<string, string> = {},
) {
  return request.post("/api/views", {
    headers: {
      "Content-Type": "application/json",
      "User-Agent": BROWSER_UA,
      ...headers,
    },
    data: JSON.stringify({ siteId, pageId }),
  });
}

function passwordField(page: Page) {
  return page.getByRole("dialog").getByRole("textbox", { name: "Password" });
}

async function openNewSiteDialog(page: Page) {
  await page.goto("/sites");
  await page.getByRole("button", { name: "New site" }).click();
  return page.getByRole("dialog", { name: "New site" });
}

async function publishSiteWithPassword(page: Page, password: string) {
  const dialog = await openNewSiteDialog(page);
  const name = `Stats gate ${Math.random().toString(36).slice(2, 6)}`;
  await dialog.getByRole("textbox", { name: "Site name" }).fill(name);
  await dialog.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  const siteId = page.url().match(/\/sites\/([0-9a-f-]+)\//)?.[1];
  const pageId = page.url().match(/\/editor\/([0-9a-f-]+)/)?.[1];
  if (!siteId || !pageId) throw new Error("ids");
  await page.getByRole("button", { name: "Publish" }).first().click();
  const publishDialog = page.getByRole("dialog").last();
  const address = await publishDialog
    .getByRole("textbox", { name: "Live at" })
    .inputValue();
  const slug = address.split("/s/").pop()?.trim();
  await publishDialog
    .getByRole("button", { name: "Publish", exact: true })
    .click();
  await expect(publishDialog.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });
  await page.keyboard.press("Escape");
  await page.goto(page.url().replace(/\/editor\/.*/, "/settings"));
  await page
    .getByRole("switch", { name: "Require a password to view this site" })
    .click();
  const field = passwordField(page);
  await field.fill(password);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Turn on" })
    .click();
  await expect(page.getByRole("status").getByText("Password on")).toBeVisible();
  return { siteId, pageId, slug };
}

test.describe("13 privacy-light stats", () => {
  test("beacon API, storage, gate, and stats UI", async ({
    browser,
    page,
    request,
  }) => {
    test.setTimeout(360_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await signInSam(page);

    const before = await visitTotal(page, NORTH_LIGHT);

    const visitor = await browser.newContext({ userAgent: BROWSER_UA });
    const vPage = await visitor.newPage();
    for (let i = 0; i < 5; i += 1) {
      const viewed = vPage.waitForResponse(
        (res) =>
          res.url().includes("/api/views") && res.request().method() === "POST",
      );
      await vPage.goto("/s/north-light", { waitUntil: "load" });
      await viewed;
    }
    await visitor.close();

    await expect
      .poll(async () => visitTotal(page, NORTH_LIGHT), { timeout: 15_000 })
      .toBe(before + 5);
    const after = before + 5;

    const bot = await postView(request, NORTH_LIGHT, NORTH_HOME, {
      "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1)",
    });
    expect(bot.status()).toBe(204);
    expect(bot.headers()["set-cookie"]).toBeUndefined();

    const prefetch = await postView(request, NORTH_LIGHT, NORTH_HOME, {
      "Sec-Purpose": "prefetch",
    });
    expect(prefetch.status()).toBe(204);
    expect(await visitTotal(page, NORTH_LIGHT)).toBe(after);

    const storageProbe = await browser.newContext({ userAgent: BROWSER_UA });
    const probe = await storageProbe.newPage();
    const viewRes = await probe.goto("/s/north-light", { waitUntil: "load" });
    expect(viewRes?.headers()["set-cookie"]).toBeUndefined();
    const storage = await probe.evaluate(() => ({
      local: localStorage.length,
      session: sessionStorage.length,
    }));
    expect(storage.local).toBe(0);
    expect(storage.session).toBe(0);
    await storageProbe.close();

    const rivertonBefore = await visitTotal(page, RIVERTON);
    expect((await postView(request, RIVERTON, RIVERTON_HOME)).status()).toBe(
      204,
    );
    expect(await visitTotal(page, RIVERTON)).toBe(rivertonBefore);

    const password = `stats-gate-${Math.random().toString(36).slice(2, 10)}`;
    const gated = await publishSiteWithPassword(page, password);
    const gatedBefore = await visitTotal(page, gated.siteId);
    expect(
      (
        await postView(request, gated.siteId, gated.pageId, {
          cookie: "",
        })
      ).status(),
    ).toBe(204);
    expect(await visitTotal(page, gated.siteId)).toBe(gatedBefore);

    const unlockCtx = await browser.newContext({ userAgent: BROWSER_UA });
    const unlock = await unlockCtx.request.post("/api/gate", {
      data: { slug: gated.slug, password, next: `/s/${gated.slug}` },
      maxRedirects: 0,
    });
    expect(unlock.status()).toBe(303);
    const cookie = unlock.headers()["set-cookie"] ?? "";
    const counted = await unlockCtx.request.post("/api/views", {
      headers: {
        "Content-Type": "application/json",
        "User-Agent": BROWSER_UA,
        cookie,
      },
      data: JSON.stringify({
        siteId: gated.siteId,
        pageId: gated.pageId,
      }),
    });
    expect(counted.status()).toBe(204);
    expect(counted.headers()["set-cookie"]).toBeUndefined();
    await unlockCtx.close();
    expect(await visitTotal(page, gated.siteId)).toBe(gatedBefore + 1);

    await page.goto(`/sites/${RIVERTON}/stats`);
    await expect(
      page.getByRole("img", { name: /Visits in the last 7 days/i }),
    ).toBeVisible();
    await expect(page.getByText("A private count of visits")).toBeVisible();
    await page.screenshot({ path: `${OUT}/1440-stats-populated.png` });

    await page.goto(`/sites/${MARA}/stats`);
    await expect(
      page.getByText("Publish your site to start counting visits."),
    ).toBeVisible();

    const emptyDialog = await openNewSiteDialog(page);
    const emptyName = `Stats empty ${Math.random().toString(36).slice(2, 6)}`;
    await emptyDialog.getByRole("textbox", { name: "Site name" }).fill(emptyName);
    await emptyDialog.getByRole("button", { name: "Create site" }).click();
    await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
      timeout: 60_000,
    });
    const emptySiteId = page.url().match(/\/sites\/([0-9a-f-]+)\//)?.[1];
    if (!emptySiteId) throw new Error("site id");
    await page
      .getByRole("button", { name: "Publish", exact: true })
      .first()
      .click();
    const publishDialog = page.getByRole("dialog").last();
    await publishDialog
      .getByRole("button", { name: "Publish", exact: true })
      .click();
    await expect(publishDialog.getByText("Published just now.")).toBeVisible({
      timeout: 60_000,
    });
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("complementary", { name: "Site" }),
    ).toContainText("Live");
    await page.goto(`/sites/${emptySiteId}/stats`);
    await expect(page.getByText("No visits yet")).toBeVisible();
    await expect(
      page.getByText("Visits to your live site will show here."),
    ).toBeVisible();
    await page.screenshot({ path: `${OUT}/1440-stats-empty.png` });
  });
});