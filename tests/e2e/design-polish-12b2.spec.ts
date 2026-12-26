import { expect, test, type Page } from "@playwright/test";

const SAM = "sam@example.com";
const RIVERTON = "5a000000-0000-4000-8000-000000000011";
const RIVERTON_HOME = "5a000000-0000-4000-8000-000000000021";

async function signInAs(page: Page, email: string) {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

async function headingBox(page: Page, name: string) {
  const title = page.getByRole("heading", { level: 1, name });
  return title.boundingBox();
}

test.describe("12b2 shell and editor flow", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("desktop canvas fills the viewport area", async ({ page }) => {
    await signInAs(page, SAM);
    await page.goto(`/sites/${RIVERTON}/editor/${RIVERTON_HOME}`);
    await expect(page.locator("[data-editor-canvas]")).toBeVisible({
      timeout: 30_000,
    });
    const metrics = await page.evaluate(() => {
      const canvas = document.querySelector("[data-editor-canvas]");
      const container = canvas?.parentElement;
      const scale = canvas?.getAttribute("data-stage-scale");
      const canvasRect = canvas?.getBoundingClientRect();
      const containerRect = container?.getBoundingClientRect();
      return {
        scale: scale ? Number(scale) : 0,
        canvasWidth: canvasRect?.width ?? 0,
        containerWidth: containerRect?.width ?? 0,
      };
    });
    expect(metrics.scale).toBeGreaterThan(0.7);
    expect(metrics.containerWidth).toBeGreaterThan(0);
    expect(metrics.canvasWidth).toBeGreaterThanOrEqual(
      metrics.containerWidth * 0.9,
    );
  });

  test("main and site titles share origin; logo and footer align", async ({
    page,
  }) => {
    await signInAs(page, SAM);
    await page.goto("/sites");
    const sitesTitle = await headingBox(page, "Sites");
    const brandSites = await page
      .getByRole("complementary", { name: "Home" })
      .getByRole("link", { name: "Studiolo" })
      .boundingBox();
    const footerSites = await page
      .locator("[data-sidebar-footer]")
      .boundingBox();
    expect(sitesTitle && brandSites && footerSites).toBeTruthy();

    await page.goto(`/sites/${RIVERTON}/settings`);
    const settingsTitle = await headingBox(page, "Settings");
    const brandSite = await page
      .getByRole("complementary", { name: "Site" })
      .getByRole("link", { name: "Studiolo" })
      .boundingBox();
    const footerSite = await page
      .locator("[data-sidebar-footer]")
      .boundingBox();
    expect(settingsTitle && brandSite && footerSite).toBeTruthy();

    if (
      sitesTitle &&
      settingsTitle &&
      brandSites &&
      brandSite &&
      footerSites &&
      footerSite
    ) {
      expect(Math.abs(sitesTitle.x - settingsTitle.x)).toBeLessThanOrEqual(2);
      expect(Math.abs(sitesTitle.y - settingsTitle.y)).toBeLessThanOrEqual(2);
      expect(Math.abs(brandSites.y - brandSite.y)).toBeLessThanOrEqual(1);
      expect(
        Math.abs(brandSites.height - brandSite.height),
      ).toBeLessThanOrEqual(1);
      expect(Math.abs(footerSites.y - footerSite.y)).toBeLessThanOrEqual(2);
    }

    await page.goto("/account");
    const accountTitle = await headingBox(page, "Account");
    await page.goto("/plan");
    const planTitle = await headingBox(page, "Plan");
    expect(accountTitle && planTitle && sitesTitle).toBeTruthy();
    if (accountTitle && planTitle && sitesTitle) {
      expect(Math.abs(accountTitle.x - sitesTitle.x)).toBeLessThanOrEqual(2);
      expect(Math.abs(planTitle.x - sitesTitle.x)).toBeLessThanOrEqual(2);
    }
  });

  test("editor hides inspector until selection", async ({ page }) => {
    await signInAs(page, SAM);
    await page.goto(`/sites/${RIVERTON}/editor/${RIVERTON_HOME}`);
    await expect(page.getByText("Click any text or image to edit")).toBeVisible(
      { timeout: 30_000 },
    );
    await expect(page.getByLabel("Alt text")).toHaveCount(0);
    await page.locator("[data-element='Hero image']").click();
    await expect(page.getByLabel("Alt text")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByLabel("Alt text")).toHaveCount(0);
  });

  test("layers collapsed on load", async ({ page }) => {
    await signInAs(page, SAM);
    await page.goto(`/sites/${RIVERTON}/editor/${RIVERTON_HOME}`);
    const toggle = page.getByRole("button", { name: "Layers" });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("list", { name: "Layers" })).toHaveCount(0);
  });

  test("settings has no site tools; clients routes use Clients breadcrumb", async ({
    page,
  }) => {
    await signInAs(page, SAM);
    await page.goto(`/sites/${RIVERTON}/settings`);
    await expect(page.getByText("Client links")).toHaveCount(0);
    await expect(page.getByText("Contact form")).toHaveCount(0);
    await page.goto(`/sites/${RIVERTON}/settings/client-links`);
    await expect(
      page
        .locator("header")
        .getByRole("navigation", { name: "Breadcrumb" })
        .getByRole("link", { name: "Clients" }),
    ).toBeVisible();
    await page.goto(`/sites/${RIVERTON}/settings/contact-form`);
    await expect(
      page
        .locator("header")
        .getByRole("navigation", { name: "Breadcrumb" })
        .getByRole("link", { name: "Clients" }),
    ).toBeVisible();
  });
});
