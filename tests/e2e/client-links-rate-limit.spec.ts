import { test } from "@playwright/test";
import { CLIENT_COPY } from "../../src/lib/sites/copy";
import {
  createClientLinkInDialog,
  goClientLinksSettings,
  publishStillSite,
  seedClientLinkRateLimitAtCap,
  signIn,
  uniqueEmail,
  userIdForEmail,
} from "./client-links-helpers";

test("the 21st client link in an hour is refused", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const email = uniqueEmail("cl-rate");
  await signIn(page, email);
  const userId = await userIdForEmail(email);
  const { siteId } = await publishStillSite(page);
  await seedClientLinkRateLimitAtCap(userId);
  await goClientLinksSettings(page, siteId);

  await createClientLinkInDialog(page, {
    name: "Rate 21",
    expectToast: CLIENT_COPY.rateLimited,
  });
});
