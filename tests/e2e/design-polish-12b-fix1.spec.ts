import { expect, test, type Page } from "@playwright/test";
import { CLIENT_COPY } from "@/lib/sites/copy";
import {
  createClientLinkInDialog,
  goClientLinksSettings,
  publishStillSite,
  signIn,
  uniqueEmail,
} from "./client-links-helpers";

const SAM = "sam@example.com";
const RIVERTON = "5a000000-0000-4000-8000-000000000011";
const SUBMISSION = "5a000000-0000-4000-8000-000000000081";

async function signInAs(page: Page, email: string) {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

test.describe("12b-fix1 polish", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("Clients desktop header shows + New client room when rooms list has rows", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await signIn(page, uniqueEmail("cl-header"));
    const { siteId } = await publishStillSite(page);
    await goClientLinksSettings(page, siteId);
    await createClientLinkInDialog(page, {
      name: "Header Row",
      dismissReady: true,
    });
    await page.reload();
    const { ROOM_COPY, SUBMISSIONS_COPY } = await import("../../src/lib/sites/copy");
    const newLink = page.getByRole("button", {
      name: new RegExp(`^\\+ ${ROOM_COPY.newRoom}$`),
    });
    await expect(newLink).toBeVisible();
    const title = page.getByRole("heading", {
      level: 1,
      name: SUBMISSIONS_COPY.title,
    });
    const titleBox = await title.boundingBox();
    const btnBox = await newLink.boundingBox();
    expect(titleBox && btnBox).toBeTruthy();
    if (titleBox && btnBox) {
      const titleMid = titleBox.y + titleBox.height / 2;
      const btnMid = btnBox.y + btnBox.height / 2;
      expect(Math.abs(btnMid - titleMid)).toBeLessThanOrEqual(4);
    }
    await expect(page.getByText(CLIENT_COPY.privacy)).toHaveCount(0);
  });

  test("submission detail breadcrumb uses sender name", async ({ page }) => {
    await signInAs(page, SAM);
    await page.goto(`/sites/${RIVERTON}/submissions/${SUBMISSION}`);
    await expect(
      page.getByRole("heading", { level: 1, name: "Hannah Price" }),
    ).toBeVisible({ timeout: 30_000 });
    const crumb = page.locator("header").getByRole("navigation", {
      name: "Breadcrumb",
    });
    await expect(crumb).toContainText("Hannah Price");
    await expect(crumb).not.toContainText("Enquiry");
  });

  test("settings save aligns to title baseline", async ({ page }) => {
    await signInAs(page, SAM);
    await page.goto(`/sites/${RIVERTON}/settings`);
    const title = page.getByRole("heading", { level: 1, name: "Settings" });
    const save = page.getByRole("button", { name: "Save changes" });
    const titleBox = await title.boundingBox();
    const saveBox = await save.boundingBox();
    expect(titleBox && saveBox).toBeTruthy();
    if (titleBox && saveBox) {
      const titleMid = titleBox.y + titleBox.height / 2;
      const saveMid = saveBox.y + saveBox.height / 2;
      expect(Math.abs(saveMid - titleMid)).toBeLessThanOrEqual(4);
    }
  });

  test("sites list reveals borderless Clients and Settings on hover", async ({
    page,
  }) => {
    await signInAs(page, SAM);
    await page.goto("/sites");
    const row = page.locator("table tbody tr").first();
    await expect(
      row.getByRole("link", { name: "Open editor", exact: true }),
    ).toHaveCount(0);
    await row.hover();
    await expect(
      row.getByRole("link", { name: "Clients", exact: true }),
    ).toBeVisible();
    await expect(
      row.getByRole("link", { name: "Settings", exact: true }),
    ).toBeVisible();
  });

  test("sites table last edited does not overlap row actions", async ({
    page,
  }) => {
    await signInAs(page, SAM);
    await page.goto("/sites");
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.reload();
    const row = page.locator("table tbody tr").first();
    await row.hover();
    const dateCell = row.locator("td").nth(3);
    const settings = row.getByRole("link", {
      name: "Settings",
      exact: true,
    });
    await expect(dateCell).toBeVisible();
    await expect(settings).toBeVisible();
    const dateBox = await dateCell.boundingBox();
    const settingsBox = await settings.boundingBox();
    expect(dateBox && settingsBox).toBeTruthy();
    if (dateBox && settingsBox) {
      expect(dateBox.x + dateBox.width).toBeLessThan(settingsBox.x);
      expect(
        settingsBox.x - (dateBox.x + dateBox.width),
      ).toBeGreaterThanOrEqual(16);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    await row.hover();
    const dateBoxWide = await dateCell.boundingBox();
    const settingsBoxWide = await settings.boundingBox();
    expect(dateBoxWide && settingsBoxWide).toBeTruthy();
    if (dateBoxWide && settingsBoxWide) {
      expect(dateBoxWide.x + dateBoxWide.width).toBeLessThan(settingsBoxWide.x);
    }
  });
});

test.describe("12b-fix2 mobile layout", () => {
  test.use({ viewport: { width: 393, height: 852 } });

  test("settings fits viewport without horizontal scroll", async ({ page }) => {
    await signInAs(page, SAM);
    await page.goto(`/sites/${RIVERTON}/settings`);
    await expect(
      page.getByRole("heading", { level: 1, name: "Settings" }),
    ).toBeVisible();
    const fit = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(fit.scrollWidth).toBeLessThanOrEqual(fit.innerWidth);
  });
});
