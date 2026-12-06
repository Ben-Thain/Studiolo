import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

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

async function assertPrivate(request: APIRequestContext, path: string) {
  for (const headers of [{}, { RSC: "1" }] as Record<string, string>[]) {
    const response = await request.get(path, { headers });
    const body = await response.text();
    expect(body).not.toContain("SECRET-TITLE");
    expect(body).not.toContain("SECRET-DESC");
    expect(body).not.toContain("og:image");
    expect(body).not.toContain("/api/assets/");
    expect(body).toMatch(/noindex,\s*nofollow/);
  }
}

test("a password-protected site does not publish its SEO metadata", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("seo"));
  const name = `Seo ${Math.random().toString(36).slice(2, 6)}`;
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page.getByRole("textbox", { name: "Site name" }).fill(name);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  await page.goto(page.url().replace(/\/editor\/.*/, "/settings"));
  await page.getByRole("textbox", { name: "Title" }).fill("SECRET-TITLE");
  await page.getByRole("textbox", { name: "Description" }).fill("SECRET-DESC");
  await page.getByRole("button", { name: "Save changes" }).click();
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
  await page.keyboard.press("Escape");
  await page
    .getByRole("switch", { name: "Require a password to view this site" })
    .click();
  await page.getByRole("textbox", { name: "Password" }).fill("correct-horse");
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("status").getByText("Password on")).toBeVisible();

  await assertPrivate(request, `/s/${slug}`);
  await assertPrivate(request, `/s/${slug}/about`);

  const known = await request.get(`/s/${slug}/about`);
  const unknown = await request.get(`/s/${slug}/no-such-page`);
  expect(unknown.status()).toBe(known.status());
  expect(await unknown.text()).toContain(
    "This site is private. Enter the password to view it.",
  );
  expect(await known.text()).toContain(
    "This site is private. Enter the password to view it.",
  );
});
