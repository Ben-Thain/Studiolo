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

function collectImageUrls(html: string): string[] {
  const srcs = new Set<string>();
  for (const match of html.matchAll(
    /\/api\/assets\/[0-9a-f-]{36}\/[0-9a-f-]{36}(?:\?[^"'\s>]*)?/gi,
  )) {
    const path = match[0].split(/["'\s]/)[0]!;
    srcs.add(path);
  }
  return [...srcs];
}

test("live images never use the Next optimizer and honor password, unpublish and delete", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("opt"));
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page.getByRole("textbox", { name: "Site name" }).fill("Optimizer Site");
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
  expect(html).not.toContain("/_next/image");
  const urls = collectImageUrls(html);
  expect(urls.length).toBeGreaterThan(0);
  for (const path of urls) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
  }
  const assetPath = urls[0]!;

  const optimizer = await request.get(
    `/_next/image?url=${encodeURIComponent(assetPath)}&w=640&q=75`,
  );
  expect(optimizer.status()).not.toBe(200);

  await page.keyboard.press("Escape");
  await page.goto(page.url().replace(/\/editor\/[^?]+/, "/settings"));
  await page.getByRole("switch", { name: "Password" }).click();
  await page.getByRole("textbox", { name: "Password" }).fill("correct-horse");
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("status").getByText("Password on")).toBeVisible();

  for (const path of urls) {
    const locked = await request.get(path);
    expect(locked.status()).toBe(403);
    expect(locked.headers()["cache-control"]).toContain("no-store");
  }
  const optLocked = await request.get(
    `/_next/image?url=${encodeURIComponent(assetPath)}&w=640&q=75`,
  );
  expect(optLocked.status()).not.toBe(200);

  await page.getByRole("switch", { name: "Password" }).click();
  await expect(
    page.getByRole("status").getByText("Password off"),
  ).toBeVisible();

  await page.getByRole("button", { name: "Unpublish" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Unpublish" })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  for (const path of urls) {
    const gone = await request.get(path);
    expect(gone.status()).toBe(404);
    expect(gone.headers()["cache-control"]).toContain("no-store");
  }

  await page
    .getByRole("button", { name: "Publish", exact: true })
    .first()
    .click();
  const pub2 = page.getByRole("dialog");
  await pub2.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(pub2.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });
  const live2 = await request.get(`/s/${slug}`);
  const urls2 = collectImageUrls(await live2.text());
  expect(urls2.length).toBeGreaterThan(0);

  await page.goto("/sites");
  await page
    .getByRole("button", { name: "Actions for Optimizer Site" })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page
    .getByRole("dialog", { name: /Delete Optimizer Site/ })
    .getByRole("textbox")
    .fill("Optimizer Site");
  await page.getByRole("button", { name: "Delete site" }).click();
  await expect(page.getByRole("link", { name: "Optimizer Site" })).toHaveCount(
    0,
  );

  for (const path of urls2) {
    const deleted = await request.get(path);
    expect(deleted.status()).toBe(404);
  }
});
