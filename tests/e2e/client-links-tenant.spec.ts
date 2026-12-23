import { expect, test } from "@playwright/test";
import {
  createClientLinkInDialog,
  goClientLinksSettings,
  insertConnectedDomain,
  publishStillSite,
  removeConnectedDomain,
  signIn,
  tokenFromClientUrl,
  uniqueEmail,
} from "./client-links-helpers";

test("custom domains serve client links under /c/ and keep the prefix on inner links", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-tenant"));
  const { siteId, slug } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, { name: "Custom Host" });
  if (!href) throw new Error("expected link");
  const token = tokenFromClientUrl(href);
  const host = `links-${slug}.example`;
  await insertConnectedDomain(siteId, host);
  try {
    const home = await request.get(`/c/${token}`, { headers: { host } });
    expect(home.status()).toBe(200);
    const homeHtml = await home.text();
    expect(homeHtml).toContain("For Custom Host");
    expect(homeHtml).toContain(`/c/${token}/about`);

    const about = await request.get(`/c/${token}/about`, { headers: { host } });
    expect(about.status()).toBe(200);
    const aboutHtml = await about.text();
    expect(aboutHtml).toContain(`/c/${token}/about`);
  } finally {
    await removeConnectedDomain(host);
  }
});
