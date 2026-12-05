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

test("unknown hosts, app routes on a custom domain, and unknown paths are 404", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const customSites = await request.get("/sites", {
    headers: { host: "rivertonhouse.example.com" },
  });
  expect(customSites.status()).toBe(404);

  const evil = await request.get("/login", {
    headers: { host: "evil.example" },
  });
  expect(evil.status()).toBe(404);
  const evilHtml = await evil.text();
  expect(evilHtml).toContain(
    `There${String.fromCharCode(0x2019)}s no live site at this address.`,
  );

  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("host"));
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page.getByRole("textbox", { name: "Site name" }).fill("Host Site");
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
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

  expect((await request.get(`/s/${slug}`)).status()).toBe(200);
  const missing = await request.get(`/s/${slug}/nope`);
  expect(missing.status()).toBe(404);
  const missingHtml = await missing.text();
  expect(missingHtml).toContain(
    `There${String.fromCharCode(0x2019)}s nothing at this address on`,
  );
  expect(missingHtml).toContain("Go to the home page");
  expect(missingHtml).toContain("Made with Studiolo");
  expect(missingHtml).toContain(`/s/${slug}`);

  const none = await request.get("/s/no-such-site-r31");
  expect(none.status()).toBe(404);
  const noneHtml = await none.text();
  expect(noneHtml).toContain(
    `There${String.fromCharCode(0x2019)}s no live site at this address.`,
  );

  const appAbout = await request.get(`/s/${slug}/about`);
  expect(appAbout.status()).toBe(200);
  const appHtml = await appAbout.text();
  expect(appHtml).toContain(`href="/s/${slug}/about"`);
  expect(appHtml).toContain(
    `rel="canonical" href="http://127.0.0.1:3000/s/${slug}/about"`,
  );

  const host = `atlas-${slug}.example`;
  const pg = await import("pg");
  const { e2eDbUrl } = await import("./db");
  const siteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  if (!siteId) throw new Error(page.url());
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    await db.query(
      `insert into public.domains (site_id, hostname, status)
       values ($1, $2, 'connected')`,
      [siteId, host],
    );
  } finally {
    await db.end();
  }
  const customAbout = await request.get("/about", { headers: { host } });
  expect(customAbout.status()).toBe(200);
  const customHtml = await customAbout.text();
  expect(customHtml).toContain('href="/about"');
  expect(customHtml).not.toContain(`/s/${slug}/about`);
  expect(customHtml).toContain(`rel="canonical" href="https://${host}/about"`);

  const customHome = await request.get("/", { headers: { host } });
  const homeHtml = await customHome.text();
  const iconHref = homeHtml.match(/rel="icon"[^>]+href="([^"]+)"/)?.[1];
  const ogUrl = homeHtml.match(
    /property="og:image"[^>]+content="([^"]+)"/,
  )?.[1];
  expect(iconHref).toMatch(/icon\?v=[0-9a-f-]{36}/);
  expect(ogUrl).toMatch(/^https:\/\/.*\/opengraph-image\?v=/);
  for (const raw of [iconHref!, ogUrl!]) {
    const path = raw.replaceAll("&amp;", "&");
    const absolute = path.startsWith("http")
      ? path
      : new URL(path, `https://${host}/`).href;
    const parsed = new URL(absolute);
    const asset = await request.get(`${parsed.pathname}${parsed.search}`, {
      headers: { host },
    });
    expect(asset.status()).toBe(200);
    expect(asset.headers()["content-type"] ?? "").toMatch(/image\//);
  }
});

test("spoofed forwarded host cannot change the canonical address", async ({
  request,
}) => {
  const res = await request.get("/s/north-light", {
    headers: { "x-forwarded-host": "evil.example" },
  });
  expect(res.status()).toBe(200);
  const html = await res.text();
  expect(html).toContain(
    'rel="canonical" href="http://127.0.0.1:3000/s/north-light"',
  );
  expect(html).not.toContain("evil.example");
});

test("studioloTenant on an app host keeps /s/ link prefixes", async ({
  request,
}) => {
  const res = await request.get("/s/north-light?studioloTenant=1");
  expect(res.status()).toBe(200);
  const html = await res.text();
  expect(html).toContain('href="/s/north-light/contact"');
  expect(html).not.toMatch(/href="\/contact"/);
});
