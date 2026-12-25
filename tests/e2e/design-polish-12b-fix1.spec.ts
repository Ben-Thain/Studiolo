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

  test("client links desktop header shows + New client link when list has rows", async ({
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
    const newLink = page.getByRole("button", {
      name: new RegExp(`^\\+ ${CLIENT_COPY.newLink}$`),
    });
    await expect(newLink).toBeVisible();
    const title = page.getByRole("heading", {
      level: 1,
      name: CLIENT_COPY.clientLinks,
    });
    const titleBox = await title.boundingBox();
    const btnBox = await newLink.boundingBox();
    expect(titleBox && btnBox).toBeTruthy();
    if (titleBox && btnBox) {
      const titleMid = titleBox.y + titleBox.height / 2;
      const btnMid = btnBox.y + btnBox.height / 2;
      expect(Math.abs(btnMid - titleMid)).toBeLessThanOrEqual(4);
    }
    await expect(page.getByText(CLIENT_COPY.privacy)).toHaveCount(1);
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

  test("sites list shows borderless row actions", async ({ page }) => {
    await signInAs(page, SAM);
    await page.goto("/sites");
    const table = page.locator("table");
    await expect(
      table.getByRole("link", { name: "Open editor", exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Clients", exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Settings", exact: true }).first(),
    ).toBeVisible();
  });
});
