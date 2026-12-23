import { expect, test } from "@playwright/test";
import {
  createClientLinkInDialog,
  goClientLinksSettings,
  insertConnectedDomain,
  normalizeClientLinkBody,
  publishStillSite,
  removeConnectedDomain,
  signIn,
  turnOffClientLink,
  turnOnClientLink,
  uniqueEmail,
  visitorContext,
} from "./client-links-helpers";

test("turned-off links and unknown tokens share the same not-found response", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-off"));
  const { siteId, slug } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, { name: "Off Test" });
  if (!href) throw new Error("expected link");
  const token = href.match(/\/c\/([a-z2-7]{16})/)?.[1];
  if (!token) throw new Error(href);

  await turnOffClientLink(page, "Off Test");
  const off = await request.get(`/s/${slug}/c/${token}`);
  const unknown = await request.get(`/s/${slug}/c/zzzzzzzzzzzzzzzz`);
  expect(off.status()).toBe(404);
  expect(unknown.status()).toBe(404);
  const offBody = normalizeClientLinkBody(await off.text(), token);
  const unknownBody = normalizeClientLinkBody(
    await unknown.text(),
    "zzzzzzzzzzzzzzzz",
  );
  expect(unknownBody).toBe(offBody);
});

test("turned-off and unknown tokens match on a custom host", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-off-custom"));
  const { siteId, slug } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, { name: "Off Custom" });
  if (!href) throw new Error("expected link");
  const token = href.match(/\/c\/([a-z2-7]{16})/)?.[1];
  if (!token) throw new Error(href);
  const host = `off-${slug}.example`;
  await insertConnectedDomain(siteId, host);
  try {
    await turnOffClientLink(page, "Off Custom");
    const off = await request.get(`/c/${token}`, { headers: { host } });
    const unknown = await request.get(`/c/zzzzzzzzzzzzzzzz`, {
      headers: { host },
    });
    expect(off.status()).toBe(404);
    expect(unknown.status()).toBe(404);
    const offBody = normalizeClientLinkBody(await off.text(), token);
    const unknownBody = normalizeClientLinkBody(
      await unknown.text(),
      "zzzzzzzzzzzzzzzz",
    );
    expect(unknownBody).toBe(offBody);
  } finally {
    await removeConnectedDomain(host);
  }
});

test("turning a link back on restores the visitor page", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-on"));
  const { siteId } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, { name: "Toggle On" });
  if (!href) throw new Error("expected link");
  await turnOffClientLink(page, "Toggle On");
  await turnOnClientLink(page, "Toggle On");

  const visitor = await visitorContext(browser);
  const guest = await visitor.newPage();
  await guest.goto(href);
  await expect(guest.getByText("For Toggle On")).toBeVisible();
  await visitor.close();
});

test("unpublish makes client links return 404", async ({ page, request }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-unpub"));
  const { siteId } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, { name: "Gone" });
  if (!href) throw new Error("expected link");
  const path = new URL(href).pathname;

  await page.goto(`/sites/${siteId}/settings`);
  await page.getByRole("button", { name: "Unpublish", exact: true }).click();
  const unpublishDialog = page.getByRole("dialog");
  await unpublishDialog
    .getByRole("button", { name: "Unpublish", exact: true })
    .click();
  await expect(unpublishDialog).toHaveCount(0, { timeout: 60_000 });

  await expect
    .poll(async () => (await request.get(path)).status(), { timeout: 60_000 })
    .toBe(404);
});
