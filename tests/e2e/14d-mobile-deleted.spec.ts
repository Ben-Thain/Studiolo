import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const SAM = "sam@example.com";
const OUT = "/opt/cursor/artifacts/14d";
const UUID = "[0-9a-f-]{36}";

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

async function createDraftSite(page: import("@playwright/test").Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/sites");
  await page.getByRole("button", { name: "New site" }).click();
  await page.getByRole("radio", { name: /Still, Photographer/i }).click();
  const name = `14d mobile ${Date.now()}`;
  await page.getByRole("textbox", { name: "Site name" }).fill(name);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  const siteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  if (!siteId) throw new Error(page.url());
  return { siteId, name };
}

test("14d mobile recently deleted and restore", async ({ page }) => {
  test.setTimeout(180_000);
  await signInSam(page);
  const { siteId, name } = await createDraftSite(page);

  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(`/sites/${siteId}/settings`);
  await page
    .getByRole("button", { name: "Delete site", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: `Delete ${name}?` });
  await dialog.getByRole("textbox").fill(name);
  await dialog.getByRole("button", { name: "Delete site" }).click();
  await expect(page).toHaveURL("/sites");
  await expect(page.getByText(`${name} deleted`)).toBeVisible();
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Recently deleted \(1\)/ }),
  ).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await page.screenshot({ path: `${OUT}/393-sites-deleted.png` });

  await page.getByRole("link", { name: /Recently deleted \(1\)/ }).click();
  await expect(page).toHaveURL("/sites/deleted");
  await expect(
    page.getByRole("heading", { name: "Recently deleted", exact: true }),
  ).toBeVisible();
  await expect(
    page.locator("header").getByRole("link", { name: "Sites" }),
  ).toBeVisible();
  const deletedRow = page.getByRole("listitem").filter({ hasText: name });
  await expect(deletedRow).toBeVisible();
  await expect(
    deletedRow.getByRole("button", { name: "Restore", exact: true }),
  ).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await page.screenshot({ path: `${OUT}/393-recently-deleted.png` });

  await deletedRow.getByRole("button", { name: "Restore", exact: true }).click();
  await expect(page).toHaveURL(/\/sites\?highlight=/);
  await expect(page.getByText(`${name} restored as a draft`)).toBeVisible();
  const row = page
    .getByRole("link", { name: name })
    .locator("xpath=ancestor::li[1]");
  await expect(row).toContainText("Draft");

  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/sites");
  await assertNoHorizontalOverflow(page);
  await page.goto("/sites/deleted");
  await expect(page).toHaveURL("/sites");
});