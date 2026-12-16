import { expect, test } from "@playwright/test";
import {
  createClientLinkInDialog,
  goClientLinksSettings,
  insertConnectedDomain,
  publishStillSite,
  removeConnectedDomain,
  signIn,
  uniqueEmail,
  visitorContext,
} from "./client-links-helpers";

test("sitemaps omit client links and page titles omit client names", async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-seo"));
  const { siteId, slug } = await publishStillSite(page, "SEO Site Title");
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, {
    name: "Secret Client Name",
    dismissReady: true,
  });
  if (!href) throw new Error("expected link");

  const host = `seo-${slug}.example`;
  await insertConnectedDomain(siteId, host);
  const sitemap = await request.get("/sitemap.xml", { headers: { host } });
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml).not.toContain("/c/");
  expect(xml).not.toContain("Secret Client Name");
  await removeConnectedDomain(host);

  const visitor = await visitorContext(browser);
  const guest = await visitor.newPage();
  await guest.goto(href);
  await expect(guest.getByText("For Secret Client Name")).toBeVisible();
  const title = await guest.title();
  expect(title).not.toContain("Secret Client Name");
  await visitor.close();
});

test("client link notes render user text without interpreting HTML", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-xss"));
  const { siteId } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const xss = '<img src=x onerror="alert(1)">';
  const href = await createClientLinkInDialog(page, {
    name: "XSS",
    note: xss,
    dismissReady: false,
  });
  if (!href) throw new Error("expected link");
  await page.keyboard.press("Escape");
  if (!href) throw new Error("expected link");

  const visitor = await visitorContext(browser);
  const guest = await visitor.newPage();
  await guest.goto(href);
  await expect(guest.getByText(xss)).toBeVisible();
  const html = await guest.content();
  expect(html).toContain("&lt;img");
  await visitor.close();
});
