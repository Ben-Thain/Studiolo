import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const SAM = "sam@example.com";
const OUT = "/opt/cursor/artifacts/14c";
const UUID = "[0-9a-f-]{36}";
function uniqueDomain() {
  return `mobile-${Date.now().toString(36)}.example.com`;
}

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
  const name = `14c domain ${Date.now()}`;
  await page.getByRole("textbox", { name: "Site name" }).fill(name);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  const siteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  if (!siteId) throw new Error(page.url());
  return siteId;
}

test("14c mobile custom domain and new site flow", async ({ page }) => {
  test.setTimeout(180_000);
  await signInSam(page);
  const siteId = await createDraftSite(page);

  await page.setViewportSize({ width: 393, height: 852 });

  await page.goto(`/sites/${siteId}/settings/domain`);
  await expect(
    page.getByRole("heading", { name: "Custom domain", exact: true }),
  ).toBeVisible();
  await expect(
    page.locator("header").getByRole("link", { name: "Settings", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Step 1 of 3")).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await page.screenshot({ path: `${OUT}/393-domain-add.png` });

  const domain = uniqueDomain();
  await page.getByRole("textbox", { name: "Your domain" }).fill(domain);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Step 2 of 3")).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByText("Add these records where you bought").first(),
  ).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await page.screenshot({ path: `${OUT}/393-domain-dns.png` });

  await page.goto(`/sites?new=1`);
  await expect(
    page.getByRole("heading", { name: "New site", exact: true }),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Step 1 of 2")).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await page.screenshot({ path: `${OUT}/393-new-site-step1.png` });

  await page.getByRole("radio", { name: /Start blank/i }).click();
  await expect(page).toHaveURL(/step=2/, { timeout: 15_000 });
  await expect(page.getByText("Step 2 of 2")).toBeVisible();
  await page.getByRole("textbox", { name: "Site name" }).fill("Mobile test site");
  await assertNoHorizontalOverflow(page);
  await page.screenshot({ path: `${OUT}/393-new-site-step2.png` });

  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(`/sites/${siteId}/settings/domain`);
  await expect(
    page.getByRole("heading", { name: "Custom domain", exact: true }),
  ).toBeVisible();
  await assertNoHorizontalOverflow(page);
  await page.goto(`/sites?new=1`);
  await expect(
    page.getByRole("heading", { name: "New site", exact: true }),
  ).toBeVisible({ timeout: 15_000 });
  await assertNoHorizontalOverflow(page);
});