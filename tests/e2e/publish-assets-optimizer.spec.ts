import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

const MOCK = "http://127.0.0.1:54399";
const UUID = "[0-9a-f-]{36}";
const IMAGE_ACCEPT = "image/avif,image/webp,*/*";
const ALLOWED_WIDTHS = new Set([
  16, 32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048,
  3840,
]);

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
  const pattern =
    /\/api\/assets\/[0-9a-f-]{36}\/[0-9a-f-]{36}(?:\?w=\d+&q=75)?/gi;
  for (const match of html.matchAll(pattern)) {
    const path = match[0].split(/[\s"']/)[0]!;
    srcs.add(path);
  }
  return [...srcs];
}

function normalizeAssetPath(path: string): string {
  const base = path.split("?")[0]!;
  return `${base}?w=1920&q=75`;
}

function baseAssetPath(assetPath: string): string {
  return assetPath.split("?")[0]!;
}

async function expectOptimizerBlocked(
  request: APIRequestContext,
  urlValue: string,
) {
  const res = await request.get(`/_next/image?url=${urlValue}&w=640&q=75`, {
    headers: { Accept: IMAGE_ACCEPT },
  });
  expect(res.status()).not.toBe(200);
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
  await expect(page).toHaveURL(new RegExp(`/sites/(${UUID})/editor/${UUID}`), {
    timeout: 60_000,
  });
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
    const res = await request.get(normalizeAssetPath(path));
    expect(res.status()).toBe(200);
  }
  const assetPath = normalizeAssetPath(urls[0]!);
  const base = baseAssetPath(assetPath);

  const optimizerVariants = [
    encodeURIComponent(assetPath),
    encodeURIComponent(`/api/./assets/${base.split("/api/assets/")[1]}`),
    encodeURIComponent(`/api/x/../assets/${base.split("/api/assets/")[1]}`),
    encodeURIComponent(`/api/as%09sets/${base.split("/api/assets/")[1]}`),
    encodeURIComponent(
      `/api\\assets\\${base.split("/api/assets/")[1]!.replaceAll("/", "\\")}`,
    ),
    encodeURIComponent(
      encodeURIComponent(`/api/assets/${base.split("/api/assets/")[1]}`),
    ),
    encodeURIComponent(`http://127.0.0.1:3000${base}`),
  ];

  for (const value of optimizerVariants) {
    await expectOptimizerBlocked(request, value);
  }

  for (const path of urls) {
    const bad = await request.get(`${path.split("?")[0]}?w=1001&q=75`);
    expect(bad.status()).toBe(400);
    expect(bad.headers()["cache-control"]).toContain("no-store");
  }

  expect(urls.length).toBeGreaterThan(0);
  const width = Number(
    new URL(
      normalizeAssetPath(urls[0]!),
      "http://127.0.0.1:3000",
    ).searchParams.get("w"),
  );
  expect(ALLOWED_WIDTHS.has(width)).toBe(true);
  const srcsetMatch = html.match(/srcset="([^"]+)"/);
  if (srcsetMatch?.[1]) {
    for (const part of srcsetMatch[1].split(",")) {
      const w = Number(part.trim().split(/\s+/).pop()?.replace(/w$/, ""));
      expect(ALLOWED_WIDTHS.has(w)).toBe(true);
    }
  }

  await page.keyboard.press("Escape");
  await page.goto(page.url().replace(/\/editor\/[^?]+/, "/settings"));
  await page.getByRole("switch", { name: "Password" }).click();
  await page.getByRole("textbox", { name: "Password" }).fill("correct-horse");
  await page.getByRole("button", { name: "Turn on" }).click();
  await expect(page.getByRole("status").getByText("Password on")).toBeVisible();

  for (const path of urls) {
    const locked = await request.get(normalizeAssetPath(path));
    expect(locked.status()).toBe(403);
    expect(locked.headers()["cache-control"]).toContain("no-store");
  }
  for (const value of optimizerVariants) {
    await expectOptimizerBlocked(request, value);
  }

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
    const gone = await request.get(normalizeAssetPath(path));
    expect(gone.status()).toBe(404);
    expect(gone.headers()["cache-control"]).toContain("no-store");
  }
  for (const value of optimizerVariants) {
    await expectOptimizerBlocked(request, value);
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
    { timeout: 60_000 },
  );

  for (const path of urls2) {
    const deleted = await request.get(path);
    expect(deleted.status()).toBe(404);
  }
});

test("a phone viewport loads a reasonably sized live image", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("mobile-img"));
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page
    .getByRole("textbox", { name: "Site name" })
    .fill("Mobile Img Site");
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/(${UUID})/editor/${UUID}`), {
    timeout: 60_000,
  });
  const siteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  if (!siteId) throw new Error(page.url());
  expect((await request.post(`${MOCK}/__seed-asset?site=${siteId}`)).ok()).toBe(
    true,
  );
  await page
    .getByRole("button", { name: "Publish", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog");
  const slug = (
    await dialog.getByRole("textbox", { name: "Live at" }).inputValue()
  )
    .split("/s/")
    .pop()
    ?.trim();
  if (!slug) throw new Error();
  await dialog.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(dialog.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });

  const requests: { url: string }[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/assets/") && req.url().includes("w=")) {
      requests.push({ url: req.url() });
    }
  });
  await page.setViewportSize({ width: 393, height: 800 });
  await page.goto(`/s/${slug}`);
  await page.waitForLoadState("networkidle");
  expect(requests.length).toBeGreaterThan(0);
  const widths = requests.map((r) => {
    const w = new URL(r.url).searchParams.get("w");
    return w ? Number(w) : 9999;
  });
  expect(Math.min(...widths)).toBeLessThanOrEqual(1080);
});
