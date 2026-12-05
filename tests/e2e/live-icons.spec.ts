import { expect, test } from "@playwright/test";

async function imageUrlsFromHtml(
  html: string,
  pageUrl: string,
): Promise<{ icons: string[]; og: string[] }> {
  const icons: string[] = [];
  for (const match of html.matchAll(/<link[^>]+rel="icon"[^>]*>/gi)) {
    const href = match[0].match(/href="([^"]+)"/)?.[1];
    if (!href) continue;
    const decoded = href.replaceAll("&amp;", "&");
    const base = pageUrl.endsWith("/") ? pageUrl : `${pageUrl}/`;
    const resolved = decoded.startsWith("http")
      ? decoded
      : new URL(decoded.startsWith("./") ? decoded.slice(2) : decoded, base)
          .href;
    icons.push(resolved);
  }
  const og: string[] = [];
  for (const match of html.matchAll(
    /<meta[^>]+property="og:image"[^>]+content="([^"]+)"/gi,
  )) {
    og.push(match[1]!.replaceAll("&amp;", "&"));
  }
  for (const match of html.matchAll(
    /<meta[^>]+name="twitter:image"[^>]+content="([^"]+)"/gi,
  )) {
    og.push(match[1]!.replaceAll("&amp;", "&"));
  }
  return { icons, og };
}

async function assertImages(
  request: import("@playwright/test").APIRequestContext,
  urls: string[],
  options: { host?: string } = {},
) {
  for (const url of [...new Set(urls)]) {
    const parsed = new URL(url);
    const res = await request.get(
      options.host ? `${parsed.pathname}${parsed.search}` : url,
      options.host ? { headers: { host: options.host } } : undefined,
    );
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"] ?? "").toMatch(/image\//);
  }
}

test("live pages ship only site icons and OG images that resolve", async ({
  request,
}) => {
  const appPaths = ["/s/north-light", "/s/north-light/contact"];
  for (const path of appPaths) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    const slug = path.match(/^\/s\/([^/]+)/)?.[1] ?? "north-light";
    const assetBase = `http://127.0.0.1:3000/s/${slug}/`;
    const pageUrl = `http://127.0.0.1:3000${path}`;
    const html = await res.text();
    const { icons, og } = await imageUrlsFromHtml(html, assetBase);
    expect(icons.length).toBeGreaterThan(0);
    for (const iconUrl of icons) {
      expect(iconUrl).not.toContain("/favicon.ico");
      expect(iconUrl).not.toContain("/s/north-light/s/north-light/");
    }
    expect(og.length).toBeGreaterThan(0);
    for (const ogUrl of og) {
      expect(ogUrl).toMatch(
        /\/s\/north-light\/opengraph-image\?v=[0-9a-f-]{36}/,
      );
      expect(ogUrl).not.toContain("/s/north-light/s/north-light/");
    }
    for (const url of [...new Set([...icons, ...og])]) {
      const res = await request.get(url);
      expect(res.status(), url).toBe(200);
      expect(res.headers()["content-type"] ?? "").toMatch(/image\//);
    }
  }

  const stale = await request.get(
    "/s/north-light/opengraph-image?v=00000000-0000-4000-8000-000000000099",
  );
  expect(stale.status()).toBe(404);
});

test("versioned icon and OG responses keep immutable cache", async ({
  request,
}) => {
  const live = await request.get("/s/north-light");
  const html = await live.text();
  const { icons, og } = await imageUrlsFromHtml(
    html,
    "http://127.0.0.1:3000/s/north-light",
  );
  expect(icons[0]).toBeTruthy();
  expect(og[0]).toBeTruthy();
  for (const url of [icons[0]!, og[0]!]) {
    const res = await request.get(url);
    expect(res.headers()["cache-control"]).toBe(
      "public, max-age=31536000, immutable",
    );
  }
});
