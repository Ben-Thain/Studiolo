import { test } from "@playwright/test";
import {
  assertClientLinkResponseHeaders,
  createClientLinkInDialog,
  goClientLinksSettings,
  insertConnectedDomain,
  publishStillSite,
  removeConnectedDomain,
  signIn,
  tokenFromClientUrl,
  uniqueEmail,
} from "./client-links-helpers";

test("client link responses on the app host are private and uncached", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-hdr-app"));
  const { siteId, slug } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, { name: "Hdr App" });
  if (!href) throw new Error("expected link");
  const token = tokenFromClientUrl(href);
  await assertClientLinkResponseHeaders(request, `/s/${slug}/c/${token}`);
});

test("client link responses on a custom host are private and uncached", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-hdr-tenant"));
  const { siteId, slug } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, { name: "Hdr Host" });
  if (!href) throw new Error("expected link");
  const token = tokenFromClientUrl(href);
  const host = `cl-${slug}.example`;
  await insertConnectedDomain(siteId, host);
  try {
    await assertClientLinkResponseHeaders(request, `/c/${token}`, {
      host,
    });
    await assertClientLinkResponseHeaders(request, `/c/${token}/about`, {
      host,
    });
  } finally {
    await removeConnectedDomain(host);
  }
});
