import { expect, test, type Page } from "@playwright/test";

const UUID = "[0-9a-f-]{36}";

function uniqueEmail(tag: string) {
  return `${tag}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}

async function signIn(page: Page, email: string) {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

async function publishStill(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("live"));
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  const name = `Still ${Math.random().toString(36).slice(2, 6)}`;
  await page.getByRole("textbox", { name: "Site name" }).fill(name);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  await page.getByRole("button", { name: "Publish" }).first().click();
  const dialog = page.getByRole("dialog").last();
  const address = await dialog
    .getByRole("textbox", { name: "Live at" })
    .inputValue();
  await dialog.getByRole("button", { name: "Publish" }).click();
  await expect(dialog.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });
  const slug = address.split("/s/").pop()?.trim();
  if (!slug) throw new Error(`no slug in ${address}`);
  return slug;
}

test("published Still uses the mobile layout below 900px", async ({ page }) => {
  test.setTimeout(120_000);
  const slug = await publishStill(page);
  await page.setViewportSize({ width: 393, height: 852 });
  const response = await page.goto(`/s/${slug}`);
  expect(response?.status()).toBe(200);
  const mobile = page.locator('[data-preview="mobile"]');
  const desktop = page.locator('[data-preview="desktop"]');
  await expect(mobile).toBeVisible();
  await expect(desktop).toHaveCSS("display", "none");
  const scrollWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(scrollWidth).toBe(393);
  const names = await mobile
    .locator("[data-element]")
    .evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute("data-element")),
    );
  const index = names.indexOf("Statement");
  expect(index).toBeGreaterThanOrEqual(0);
  const statement = mobile.locator("[data-element]").nth(index);
  const following = mobile.locator("[data-element]").nth(index + 1);
  const statementBox = await statement.boundingBox();
  const nextBox = await following.boundingBox();
  expect(statementBox).toBeTruthy();
  expect(nextBox).toBeTruthy();
  expect(statementBox!.y + statementBox!.height).toBeLessThanOrEqual(
    nextBox!.y + 1,
  );

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(desktop).toBeVisible();
  await expect(mobile).toHaveCSS("display", "none");
  await expect(
    page.getByRole("link", { name: "Made with Studiolo" }),
  ).toHaveAttribute("href", `http://127.0.0.1:3000/?ref=${slug}`);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    `http://127.0.0.1:3000/s/${slug}`,
  );
});
