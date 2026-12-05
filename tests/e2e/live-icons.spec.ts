import { expect, test } from "@playwright/test";

test("live pages ship only site icons that resolve", async ({ request }) => {
  const paths = ["/s/north-light", "/s/north-light/contact"];
  for (const path of paths) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    const html = await res.text();
    const icons = [...html.matchAll(/<link[^>]+rel="icon"[^>]*>/gi)].map(
      (m) => m[0],
    );
    expect(icons.length).toBeGreaterThan(0);
    for (const tag of icons) {
      expect(tag).not.toContain("/favicon.ico");
      const href = tag.match(/href="([^"]+)"/)?.[1];
      expect(href).toBeTruthy();
      const decoded = href!.replaceAll("&amp;", "&");
      const iconUrl = decoded.startsWith("http")
        ? decoded
        : new URL(decoded, `http://127.0.0.1:3000${path}`).href;
      const iconRes = await request.get(iconUrl);
      expect(iconRes.status()).toBe(200);
      expect(iconRes.headers()["content-type"] ?? "").toMatch(/image\//);
    }
    expect(html).toMatch(/opengraph-image\?v=[0-9a-f-]{36}/);
  }

  const stale = await request.get(
    "/s/north-light/opengraph-image?v=00000000-0000-4000-8000-000000000099",
  );
  expect(stale.status()).toBe(404);
});
