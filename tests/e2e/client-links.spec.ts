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

test("name-only client link opens with note band", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl"));
  const { siteId } = await publishStillSite(page, "Client Link Site");
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, {
    name: "Acme Studio",
    dismissReady: true,
  });
  if (!href) throw new Error("expected link url");

  const visitor = await visitorContext(browser);
  const guest = await visitor.newPage();
  await guest.goto(href);
  await expect(guest.getByText("For Acme Studio")).toBeVisible();
  await expect(guest.getByText("Made with Studiolo")).toBeVisible();

  await page.reload();
  await expectClientLinksListText(page, "Opened once", { timeout: 30_000 });

  await guest.close();
  await visitor.close();
});
