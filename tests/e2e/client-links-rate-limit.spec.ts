import { test } from "@playwright/test";
import { CLIENT_COPY } from "../../src/lib/sites/copy";
import {
  createClientLinkInDialog,
  goClientLinksSettings,
  publishStillSite,
  signIn,
  uniqueEmail,
} from "./client-links-helpers";

test("the 21st client link in an hour is refused", async ({ page }) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-rate"));
  const { siteId } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);

  for (let i = 0; i < 20; i += 1) {
    await createClientLinkInDialog(page, {
      name: `Rate ${i}`,
      dismissReady: true,
    });
  }

  await createClientLinkInDialog(page, {
    name: "Rate 21",
    expectToast: CLIENT_COPY.rateLimited,
  });
});
