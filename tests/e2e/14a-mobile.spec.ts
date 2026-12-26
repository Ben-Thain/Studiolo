import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const SAM = "sam@example.com";
const RIVERTON = "5a000000-0000-4000-8000-000000000011";
const RIVERTON_HOME = "5a000000-0000-4000-8000-000000000021";
const OUT = "/opt/cursor/artifacts/14a";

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

test("14a mobile shell, editor sheets, publish; desktop shell intact", async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  await signInSam(page);
  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(`/sites/${RIVERTON}/editor/${RIVERTON_HOME}`);
  const canvas = page.locator('[data-preview="mobile"][data-editor-canvas]');
  await expect(canvas).toBeVisible({ timeout: 60_000 });

  const scrollWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(scrollWidth).toBeLessThanOrEqual(393);

  await page.getByRole("button", { name: "Riverton House" }).click();
  const menu = page.getByRole("dialog");
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("link", { name: "Clients" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Settings" })).toBeVisible();
  await page.screenshot({ path: `${OUT}/393-mobile-site-menu.png` });
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Layers" }).click();
  await expect(page.getByRole("dialog", { name: "Layers" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Layers" })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("dialog", { name: "Add" })).toBeVisible();
  await expect(page.getByText("Adds to both layouts")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Publish" }).click();
  await expect(
    page.getByRole("dialog", { name: /Publish Riverton House/i }),
  ).toBeVisible();
  await expect(page.getByText("Live at")).toBeVisible();
  await page.screenshot({ path: `${OUT}/393-mobile-publish.png` });
  await page.keyboard.press("Escape");

  await page.screenshot({ path: `${OUT}/393-mobile-editor.png` });

  const desktop = await browser.newPage();
  await desktop.setViewportSize({ width: 1440, height: 900 });
  await signInSam(desktop);
  await desktop.goto(`/sites/${RIVERTON}/editor/${RIVERTON_HOME}`);
  await expect(
    desktop.getByRole("complementary", { name: "Site" }),
  ).toBeVisible();
  await expect(
    desktop
      .getByRole("navigation", { name: "Site" })
      .getByRole("link", { name: "Clients", exact: true }),
  ).toBeVisible();
  await expect(desktop.locator("[data-layers-slot]")).toBeVisible();
  await desktop.close();
});