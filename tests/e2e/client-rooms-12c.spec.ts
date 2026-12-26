import { expect, test } from "@playwright/test";
import { ROOM_COPY } from "../../src/lib/sites/copy";
import { CLIENT_COPY } from "../../src/lib/sites/copy";
import {
  publishStillSite,
  signIn,
  uniqueEmail,
  visitorContext,
  UUID_RE,
} from "./client-links-helpers";

test.describe("12c client rooms", () => {
  test("new room, proposal, accept, and pro workspace", async ({
    page,
    browser,
  }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, uniqueEmail("cr"));
    const { siteId } = await publishStillSite(page, "Rooms Site");
    await page.goto(`/sites/${siteId}/submissions`);
    await expect(
      page.getByRole("heading", { level: 2, name: ROOM_COPY.sectionTitle }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: `+ ${ROOM_COPY.newRoom}` })
      .first()
      .click();
    const dialog = page.getByRole("dialog").last();
    await expect(dialog.getByLabel("Who’s it for?")).toBeVisible();
    await dialog.getByLabel("Who’s it for?").fill("Taylor Lane");
    await dialog.getByRole("button", { name: CLIENT_COPY.create }).click();
    const urlBox = page.getByTestId("client-link-ready-url");
    await expect(urlBox).toBeVisible({ timeout: 30_000 });
    const href =
      (await urlBox.inputValue().catch(() => "")) ||
      (await urlBox.textContent())?.trim() ||
      "";
    if (!href) throw new Error("no room url");
    await page.getByRole("button", { name: "Done" }).click();
    await page.reload();

    await expect(
      page.getByRole("link", { name: "Taylor Lane" }).first(),
    ).toBeVisible({ timeout: 30_000 });
    await page.getByRole("link", { name: "Taylor Lane" }).first().click();
    await expect(page).toHaveURL(new RegExp(`/sites/${siteId}/rooms/${UUID_RE}`));

    await page.getByLabel(ROOM_COPY.proposalSummary).fill("A calm studio refresh.");
    await page.getByLabel(ROOM_COPY.price).fill("£4,200");
    await page.getByRole("button", { name: "Save changes" }).click();

    const visitor = await visitorContext(browser);
    const guest = await visitor.newPage();
    await guest.goto(href);
    await expect(guest.getByText("A calm studio refresh.")).toBeVisible();
    await guest.getByRole("button", { name: ROOM_COPY.accept }).click();
    await expect(guest.getByText(ROOM_COPY.proposalAccepted)).toBeVisible({
      timeout: 30_000,
    });

    await page.reload();
    await expect(
      page.getByRole("button", { name: ROOM_COPY.stageActive }).first(),
    ).toBeVisible();
    await guest.close();
    await visitor.close();
  });

  test("settings client-links redirects to submissions", async ({ page }) => {
    await signIn(page, uniqueEmail("rd"));
    const { siteId } = await publishStillSite(page, "Redirect Site");
    await page.goto(`/sites/${siteId}/settings/client-links`);
    await expect(page).toHaveURL(`/sites/${siteId}/submissions`);
  });
});