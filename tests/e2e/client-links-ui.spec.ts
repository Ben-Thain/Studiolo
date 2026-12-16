import { expect, test } from "@playwright/test";
import { CLIENT_COPY } from "../../src/lib/sites/copy";
import {
  createClientLinkInDialog,
  goClientLinksSettings,
  publishStillSite,
  signIn,
  uniqueEmail,
} from "./client-links-helpers";

test("phone viewports open the client link form in a sheet", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-ui-phone"));
  const { siteId } = await publishStillSite(page);
  await page.setViewportSize({ width: 393, height: 852 });
  await goClientLinksSettings(page, siteId);
  await page.getByRole("button", { name: /Make a link for a client/i }).click();
  const sheet = page.getByRole("dialog").last();
  await expect(sheet.getByText(CLIENT_COPY.dialogTitleNew)).toBeVisible();
  await expect(
    sheet.getByRole("button", { name: CLIENT_COPY.create }),
  ).toBeVisible();
  await sheet.getByLabel("Who’s it for?").fill("Phone");
  await sheet.getByRole("button", { name: CLIENT_COPY.create }).click();
  await expect(sheet.getByText("Link ready for Phone")).toBeVisible({
    timeout: 30_000,
  });
});

test("the live publish popover lists client link rows", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-ui-pop"));
  const { siteId } = await publishStillSite(page);
  const editorUrl = page.url();
  await goClientLinksSettings(page, siteId);
  await createClientLinkInDialog(page, {
    name: "Popover Row",
    dismissReady: true,
  });

  await page.goto(editorUrl);
  await page.getByRole("button", { name: "Publish" }).first().click();
  await expect(page.getByText(CLIENT_COPY.makeLink)).toBeVisible();
  await expect(page.getByText(CLIENT_COPY.clientLinks)).toBeVisible();
  await expect(page.getByText(CLIENT_COPY.activeCount(1))).toBeVisible();
});
