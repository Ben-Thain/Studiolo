import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";

const FIXTURES = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../fixtures",
);
const UUID = "[0-9a-f-]{36}";

function uniqueEmail() {
  return `settings.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}

async function signIn(page: Page) {
  const email = uniqueEmail();
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

test("settings saves the name, password, social image and opens delete", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await signIn(page);
  const name = `Settings ${Math.random().toString(36).slice(2, 6)}`;
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page.getByRole("textbox", { name: "Site name" }).fill(name);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  const siteId = page.url().match(/sites\/([0-9a-f-]{36})/)?.[1];
  if (!siteId) throw new Error("site id");
  await page.goto(`/sites/${siteId}/settings`);
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save changes" }),
  ).toBeDisabled();

  const renamed = `${name} renamed`;
  await page.getByRole("textbox", { name: "Site name" }).fill(renamed);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(
    page.getByRole("banner").getByText(renamed).first(),
  ).toBeVisible();

  const form = page.locator("form");
  const before = Number(await form.getAttribute("data-gate-version"));
  await page
    .getByRole("switch", { name: "Require a password to view this site" })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Set a password" }),
  ).toBeVisible();
  await expect(
    page.getByRole("switch", { name: "Require a password to view this site" }),
  ).not.toBeChecked();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Password" })
    .fill("correct horse");
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("status").getByText("Password on")).toBeVisible();
  await expect(
    page.getByRole("switch", { name: "Require a password to view this site" }),
  ).toBeChecked();

  await page.getByRole("button", { name: "Change", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Password" })
    .fill("correct horse 2");
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("status").getByText("Password on")).toBeVisible();
  await expect
    .poll(async () => Number(await form.getAttribute("data-gate-version")))
    .toBeGreaterThan(before);

  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles(path.join(FIXTURES, "photo-1600.jpg"));
  await expect(page.locator("[data-og-preview] img")).toBeVisible();

  await page.getByRole("button", { name: "Delete site" }).click();
  await expect(
    page.getByRole("dialog", { name: `Delete ${renamed}?` }),
  ).toBeVisible();
  await expect(page.getByLabel(`Type ${renamed} to confirm`)).toBeVisible();
});
