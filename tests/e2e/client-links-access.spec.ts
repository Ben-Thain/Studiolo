import { expect, test } from "@playwright/test";
import {
  createClientLinkInDialog,
  goClientLinksSettings,
  publishStillSite,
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
  expect(unknown.status()).toBe(off.status());
  const offBody = await off.text();
  const unknownBody = await unknown.text();
  for (const snippet of ["Page not found", "Made with Studiolo"]) {
    expect(offBody).toContain(snippet);
    expect(unknownBody).toContain(snippet);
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
