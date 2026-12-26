import { expect, test } from "@playwright/test";
import { ROOM_COPY } from "../../src/lib/sites/copy";
import { CLIENT_COPY } from "../../src/lib/sites/copy";
import {
  publishStillSite,
  signIn,
  uniqueEmail,
  UUID_RE,
} from "./client-links-helpers";

test.describe("12d room messages", () => {
  test("pro room shows messages column", async ({ page }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, uniqueEmail("12d"));
    const { siteId } = await publishStillSite(page, "Messages Site");
    await page.goto(`/sites/${siteId}/submissions`);
    await page
      .getByRole("button", { name: `+ ${ROOM_COPY.newRoom}` })
      .first()
      .click();
    const dialog = page.getByRole("dialog").last();
    await dialog.getByLabel("Who’s it for?").fill("Linden Ceramics");
    await dialog.getByRole("button", { name: CLIENT_COPY.create }).click();
    await page.getByRole("button", { name: "Done" }).click();
    await page.reload();
    await page.getByRole("link", { name: "Linden Ceramics" }).first().click();
    await expect(page).toHaveURL(
      new RegExp(`/sites/${siteId}/rooms/${UUID_RE}`),
    );
    await expect(page.getByText("Messages (email relay)")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Send email" }),
    ).toBeVisible();
  });
});