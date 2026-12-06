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

test("the first request after publish, unpublish, password and delete is fresh", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cache"));
  const name = `Cache ${Math.random().toString(36).slice(2, 6)}`;
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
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
  const slug = address.split("/s/").pop()?.trim();
  if (!slug) throw new Error(address);
  await dialog.getByRole("button", { name: "Publish" }).click();
  await expect(dialog.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });

  const live = await request.get(`/s/${slug}`);
  expect(live.status()).toBe(200);
  expect(await live.text()).toContain("Photographs");

  await page.goto(page.url().replace(/\/editor\/.*/, "/settings"));
  await page.getByRole("button", { name: "Unpublish" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Unpublish" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const unpublished = await request.get(`/s/${slug}`);
  expect(unpublished.status()).toBe(404);

  await page.getByRole("button", { name: "Publish" }).first().click();
  const again = page.getByRole("dialog").last();
  await again.getByRole("button", { name: "Publish" }).click();
  await expect(again.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });
  const republished = await request.get(`/s/${slug}`);
  expect(republished.status()).toBe(200);
  expect(await republished.text()).toContain("Photographs");
  await page.keyboard.press("Escape");

  await page.goto(page.url().replace(/\/editor\/.*/, "/settings"));
  await page
    .getByRole("switch", { name: "Require a password to view this site" })
    .click();
  const passwordDialog = page.getByRole("dialog");
  const pwd = passwordDialog.getByRole("textbox", { name: "Password" });
  await pwd.click();
  await pwd.fill("");
  await pwd.pressSequentially("correct-horse", { delay: 20 });
  await passwordDialog.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("status").getByText("Password on")).toBeVisible();
  const lockedPage = await page.context().newPage();
  await lockedPage.goto(`/s/${slug}`);
  await expect(
    lockedPage.getByText(
      "This site is private. Enter the password to view it.",
    ),
  ).toBeVisible();
  const lockedHtml = await lockedPage.content();
  expect(lockedHtml).not.toContain("Photographs");
  expect(lockedHtml).not.toContain("/api/assets/");
  await lockedPage.close();

  await page.getByRole("button", { name: "Delete site" }).click();
  await page
    .getByRole("textbox", { name: `Type ${name} to confirm` })
    .fill(name);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete site" })
    .click();
  await expect(page).toHaveURL(/\/sites\/?$/, { timeout: 60_000 });
  const deleted = await request.get(`/s/${slug}`);
  expect(deleted.status()).toBe(404);
});
