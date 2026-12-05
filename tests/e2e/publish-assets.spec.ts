import { expect, test, type Page } from "@playwright/test";

const MOCK = "http://127.0.0.1:54399";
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

test("a published asset is tagged, then blocked as soon as the site changes", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("asset"));
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page.getByRole("textbox", { name: "Site name" }).fill("Asset Site");
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/(${UUID})/editor/${UUID}`));
  const siteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  if (!siteId) throw new Error(page.url());
  const seeded = await request.post(`${MOCK}/__seed-asset?site=${siteId}`);
  expect(seeded.ok()).toBe(true);

  await page
    .getByRole("button", { name: "Publish", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  const address = await dialog
    .getByRole("textbox", { name: "Live at" })
    .inputValue();
  const slug = address.split("/s/").pop()?.trim();
  if (!slug) throw new Error(address);
  await dialog.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(dialog.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });

  const live = await request.get(`/s/${slug}`);
  const html = await live.text();
  const assetPath = html.match(
    /\/api\/assets\/[0-9a-f-]{36}\/[0-9a-f-]{36}/,
  )?.[0];
  if (!assetPath) throw new Error("live page has no published asset");

  const fresh = await request.get(assetPath);
  expect(fresh.status()).toBe(200);
  expect(fresh.headers()["vercel-cache-tag"]).toBe(`site:${siteId}`);

  await page.keyboard.press("Escape");
  await page.goto(page.url().replace(/\/editor\/[^?]+/, "/settings"));
  await page.getByRole("switch", { name: "Password" }).click();
  await page.getByRole("textbox", { name: "Password" }).fill("correct-horse");
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("status").getByText("Password on")).toBeVisible();

  const locked = await request.get(assetPath);
  expect(locked.status()).toBe(403);
  expect(locked.headers()["cache-control"]).toContain("no-store");

  await page.getByRole("button", { name: "Unpublish" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Unpublish" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const gone = await request.get(assetPath);
  expect(gone.status()).toBe(404);
  expect(gone.headers()["cache-control"]).toContain("no-store");
});
