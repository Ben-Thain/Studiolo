import { expect, test, type Page } from "@playwright/test";

const UUID = "[0-9a-f-]{36}";

function uniqueEmail(tag: string) {
  return `${tag}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}

async function createSite(page: Page) {
  const email = uniqueEmail("keys");
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await page.getByRole("textbox", { name: "Site name" }).fill("Key Site");
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`));
}

test("Ctrl+Enter opens one publish panel, and only in the editor", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await createSite(page);
  await page.keyboard.press("Control+Enter");
  const dialogs = page.getByRole("dialog");
  await expect(dialogs).toHaveCount(1);
  await expect(dialogs.getByRole("button", { name: "Publish" })).toBeEnabled();
  await dialogs.getByRole("button", { name: "Publish" }).click({ trial: true });

  await page.keyboard.press("Escape");
  await expect(dialogs).toHaveCount(0);

  await page.setViewportSize({ width: 393, height: 852 });
  await page.keyboard.press("Control+Enter");
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(page.locator("[data-sheet-handle]")).toBeVisible();

  await page.keyboard.press("Escape");
  await page.goto(page.url().replace(/\/editor\/[^?]+/, "/settings"));
  await page.keyboard.press("Control+Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
