import { expect, test } from "@playwright/test";
import {
  createClientLinkInDialog,
  expectClientLinksListText,
  goClientLinksSettings,
  publishStillSite,
  signIn,
  uniqueEmail,
  visitorContext,
} from "./client-links-helpers";

test("owner opens do not increment the client link counter", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-owner"));
  const { siteId } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, { name: "Owner Skip" });
  if (!href) throw new Error("expected link");

  await page.goto(href);
  await expect(page.getByText("For Owner Skip")).toBeVisible();
  await goClientLinksSettings(page, siteId);
  await expectClientLinksListText(page, "Not opened yet");

  const visitor = await visitorContext(browser);
  const guest = await visitor.newPage();
  await guest.goto(href);
  await goClientLinksSettings(page, siteId);
  await expectClientLinksListText(page, "Opened once", { timeout: 30_000 });
  await visitor.close();
});

test("the same visitor is counted at most once per day", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-dedupe"));
  const { siteId } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, { name: "Dedupe" });
  if (!href) throw new Error("expected link");

  const visitor = await visitorContext(browser);
  const guest = await visitor.newPage();
  await guest.goto(href);
  await guest.reload();
  await guest.goto(href);

  await goClientLinksSettings(page, siteId);
  await page.reload();
  await expectClientLinksListText(page, "Opened once", { timeout: 60_000 });
  await expect(page.getByText(/Opened 2 times/)).toHaveCount(0);
  await visitor.close();
});
