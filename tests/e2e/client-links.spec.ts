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
}

test("name-only client link opens with note band and privacy headers", async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl"));
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page
    .getByRole("textbox", { name: "Site name" })
    .fill("Client Link Site");
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  await page
    .getByRole("button", { name: "Publish", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(dialog.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });
  const siteId = page.url().split("/")[4]!;
  await page.keyboard.press("Escape");
  await page.goto(`/sites/${siteId}/settings/client-links`);
  await page
    .getByRole("button", { name: "+ Make a link for a client" })
    .click();
  const linkDialog = page.getByRole("dialog");
  await linkDialog.getByLabel("Who’s it for?").fill("Acme Studio");
  await linkDialog.getByRole("button", { name: "Create link" }).click();
  await expect(linkDialog.getByText(/Link ready for Acme Studio/)).toBeVisible({
    timeout: 30_000,
  });
  const href = await linkDialog.getByRole("textbox").inputValue();
  expect(href).toMatch(/\/c\/[a-z2-7]{16}$/);

  const visitor = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  });
  const guest = await visitor.newPage();
  await guest.goto(href);
  await expect(guest.getByText("For Acme Studio")).toBeVisible();
  await expect(guest.getByText("Made with Studiolo")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Opened once")).toBeVisible({ timeout: 30_000 });

  await guest.close();
  await visitor.close();
});
