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
  await dialog
    .getByRole("button", { name: "Make a link for a client" })
    .click();
  await dialog.getByLabel("Who’s it for?").fill("Acme Studio");
  await dialog.getByRole("button", { name: "Create link" }).click();
  const privateField = dialog.getByRole("textbox", { name: "Private link" });
  await expect(privateField).toBeVisible({ timeout: 30_000 });
  const href = await privateField.inputValue();
  expect(href).toMatch(/\/c\/[a-z2-7]{16}$/);

  const visitor = await browser.newContext();
  const guest = await visitor.newPage();
  await guest.goto(href);
  await expect(guest.getByText("For Acme Studio")).toBeVisible();
  await expect(guest.getByText("Made with Studiolo")).toBeVisible();

  const head1 = await request.fetch(href, { maxRedirects: 0 });
  const cache1 = head1.headers()["cache-control"] ?? "";
  expect(cache1).toContain("private");
  expect(head1.headers()["x-robots-tag"]).toContain("noindex");

  await page.goto(
    `/sites/${(await page.url()).split("/")[4]}/settings/client-links`,
  );
  await expect(page.getByText("Opened once")).toBeVisible({ timeout: 30_000 });

  await guest.close();
  await visitor.close();
});
