import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const SAM = "sam@example.com";
const RIVERTON = "5a000000-0000-4000-8000-000000000011";
const RIVERTON_HOME = "5a000000-0000-4000-8000-000000000021";
const OUT = "/opt/cursor/artifacts/14b";

test.beforeAll(() => {
  mkdirSync(OUT, { recursive: true });
});

async function signInSam(page: import("@playwright/test").Page) {
  const tokenHash = `ok.${Buffer.from(SAM).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

async function assertNoHorizontalOverflow(page: import("@playwright/test").Page) {
  const scrollWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  const clientWidth = await page.evaluate(
    () => document.documentElement.clientWidth,
  );
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
}

test("14b mobile site areas and desktop regression", async ({ browser, page }) => {
  test.setTimeout(300_000);
  await signInSam(page);
  await page.setViewportSize({ width: 393, height: 852 });

  await page.goto(`/sites/${RIVERTON}/pages`);
  await expect(page.getByRole("heading", { name: "Pages", exact: true })).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await page.getByRole("button", { name: /Menu for/i }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "Rename" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.screenshot({ path: `${OUT}/393-mobile-pages.png` });

  await page.goto(`/sites/${RIVERTON}/clients`);
  await expect(page.getByRole("heading", { name: "Clients", exact: true })).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await page.screenshot({ path: `${OUT}/393-mobile-clients.png` });

  const enquiry = page.getByRole("link", { name: /Hannah/i }).first();
  if (await enquiry.isVisible()) {
    await enquiry.click();
    await assertNoHorizontalOverflow(page);
    await expect(
      page.getByRole("link", { name: "Reply by email" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Clients" }).click();
  }

  await page.goto(`/sites/${RIVERTON}/stats`);
  await expect(page.getByRole("heading", { name: "Stats", exact: true })).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await page.screenshot({ path: `${OUT}/393-mobile-stats.png` });

  await page.goto(`/sites/${RIVERTON}/settings`);
  await expect(page.getByRole("heading", { name: "Settings", exact: true })).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await page.getByRole("button", { name: /^Password\b/ }).click();
  await expect(
    page.getByRole("switch", { name: /Require a password/i }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Settings$/ }).click();
  await page.getByRole("button", { name: /Search and sharing/ }).click();
  await expect(
    page.locator("[data-settings-mobile-sharing]").getByLabel("Title"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.screenshot({ path: `${OUT}/393-mobile-settings.png` });

  const desktop = await browser.newPage();
  await desktop.setViewportSize({ width: 1440, height: 900 });
  await signInSam(desktop);
  await desktop.goto(`/sites/${RIVERTON}/editor/${RIVERTON_HOME}`);
  await expect(
    desktop.getByRole("complementary", { name: "Site" }),
  ).toBeVisible();
  await desktop.goto(`/sites/${RIVERTON}/pages`);
  await expect(desktop.getByRole("button", { name: "New page" })).toBeVisible();
  await desktop.goto(`/sites/${RIVERTON}/clients`);
  await expect(
    desktop.getByRole("heading", { name: "Clients", exact: true }),
  ).toBeVisible();
  await desktop.close();
});