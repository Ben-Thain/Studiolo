import { expect, test, type Page } from "@playwright/test";

async function collectIconHrefs(page: Page): Promise<string[]> {
  return page.$$eval('link[rel="icon"]', (nodes) =>
    nodes.map((node) => (node as HTMLLinkElement).href),
  );
}

async function collectOgUrls(page: Page): Promise<string[]> {
  const og = await page.$$eval('meta[property="og:image"]', (nodes) =>
    nodes.map((node) => (node as HTMLMetaElement).content),
  );
  const twitter = await page.$$eval('meta[name="twitter:image"]', (nodes) =>
    nodes.map((node) => (node as HTMLMetaElement).content),
  );
  return [...og, ...twitter];
}

test("live pages ship icon and OG URLs the browser resolves correctly", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  await page.goto("/s/north-light");
  await expect(page).toHaveTitle(/North Light/);
  const homeIcons = await collectIconHrefs(page);
  expect(homeIcons.length).toBeGreaterThan(0);
  for (const href of homeIcons) {
    expect(href).toMatch(/\/s\/north-light\/icon\?v=[0-9a-f-]{36}/);
    expect(href).not.toMatch(/\/s\/icon\?/);
    const res = await request.get(href.replace(/^https?:\/\/[^/]+/, ""));
    expect(res.status(), href).toBe(200);
    expect(res.headers()["content-type"] ?? "").toMatch(/image\//);
  }
  for (const ogUrl of await collectOgUrls(page)) {
    expect(ogUrl).toMatch(/\/s\/north-light\/opengraph-image\?v=[0-9a-f-]{36}/);
    const res = await request.get(ogUrl.replace(/^https?:\/\/[^/]+/, ""));
    expect(res.status(), ogUrl).toBe(200);
  }

  await page.goto("/s/north-light/contact");
  const contactIcons = await collectIconHrefs(page);
  expect(contactIcons.length).toBeGreaterThan(0);
  for (const href of contactIcons) {
    expect(href).toMatch(/\/s\/north-light\/icon\?v=[0-9a-f-]{36}/);
  }

});

test("versioned icon and OG responses keep immutable cache", async ({
  request,
}) => {
  const live = await request.get("/s/north-light");
  const html = await live.text();
  const iconPath =
    html.match(/href="(\/s\/north-light\/icon\?v=[^"]+)"/)?.[1] ??
    html.match(/rel="icon"[^>]+href="([^"]+)"/)?.[1]?.replaceAll("&amp;", "&");
  const ogPath =
    html.match(/content="([^"]*\/opengraph-image\?v=[^"]+)"/)?.[1] ??
    html.match(/property="og:image"[^>]+content="([^"]+)"/)?.[1];
  expect(iconPath).toBeTruthy();
  expect(ogPath).toBeTruthy();
  for (const path of [iconPath!, ogPath!.replace(/^https?:\/\/[^/]+/, "")]) {
    const res = await request.get(
      path.startsWith("http") ? path.replace(/^https?:\/\/[^/]+/, "") : path,
    );
    expect(res.headers()["cache-control"]).toBe(
      "public, max-age=31536000, immutable",
    );
  }
});
