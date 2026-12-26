import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { CLIENT_COPY } from "../../src/lib/sites/copy";
import { ROOM_COPY, SUBMISSIONS_COPY } from "../../src/lib/sites/copy";
import { publishStillSite, signIn, uniqueEmail } from "./client-links-helpers";

const OUT = "/opt/cursor/artifacts/12c";

test.describe("12c screenshots", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("clients hub and room workspace", async ({ page }) => {
    test.setTimeout(180_000);
    await mkdir(OUT, { recursive: true });
    await signIn(page, uniqueEmail("sc"));
    const { siteId } = await publishStillSite(page, "Screenshot Rooms");
    await page.goto(`/sites/${siteId}/submissions`);
    await expect(page.getByRole("heading", { level: 1, name: SUBMISSIONS_COPY.title })).toBeVisible();
    await page.screenshot({ path: `${OUT}/1440-clients-hub.png`, fullPage: true });

    await page
      .getByRole("button", { name: `+ ${ROOM_COPY.newRoom}` })
      .first()
      .click();
    await page.screenshot({ path: `${OUT}/1440-new-client-room-dialog.png` });

    const dialog = page.getByRole("dialog").last();
    await dialog.getByLabel("Who’s it for?").fill("Screenshot Client");
    await dialog.getByRole("button", { name: CLIENT_COPY.create }).click();
    await expect(page.getByTestId("client-link-ready-url")).toBeVisible({
      timeout: 30_000,
    });
    await page.screenshot({ path: `${OUT}/1440-room-ready.png` });
    await page.getByRole("button", { name: CLIENT_COPY.done }).click();
    await page.getByRole("link", { name: "Screenshot Client" }).first().click();
    await expect(page.getByRole("heading", { name: "Screenshot Client" })).toBeVisible({
      timeout: 15_000,
    });
    await page.screenshot({ path: `${OUT}/1440-pro-room.png`, fullPage: true });
  });
});