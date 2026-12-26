import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const SAM = "sam@example.com";
const RIVERTON = "5a000000-0000-4000-8000-000000000011";
const RIVERTON_HOME = "5a000000-0000-4000-8000-000000000021";
const OUT = "/opt/cursor/artifacts/12b2";

test.beforeAll(() => {
  mkdirSync(OUT, { recursive: true });
});

async function signInSam(page: import("@playwright/test").Page) {
  const tokenHash = `ok.${Buffer.from(SAM).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

test.describe("12b2 screenshots", () => {
  test("desktop captures", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await signInSam(page);
    await page.goto("/sites");
    const rivertonRow = page.locator("table tbody tr").filter({
      hasText: "Riverton House",
    });
    await rivertonRow.hover();
    await page.screenshot({ path: `${OUT}/1440-sites.png` });

    await page.goto("/account");
    await page.screenshot({ path: `${OUT}/1440-account.png` });

    await page.goto("/plan");
    await page.screenshot({ path: `${OUT}/1440-plan.png` });

    await page.goto(`/sites/${RIVERTON}/editor/${RIVERTON_HOME}`);
    await expect(page.locator("[data-editor-canvas]")).toBeVisible({
      timeout: 30_000,
    });
    await page.screenshot({ path: `${OUT}/1440-editor-rest.png` });

    await page.locator("[data-element='Hero image']").click();
    await page.screenshot({ path: `${OUT}/1440-editor-selected.png` });

    await page.getByRole("button", { name: "More" }).click();
    await page.screenshot({ path: `${OUT}/1440-editor-selected-more.png` });

    await page.goto(`/sites/${RIVERTON}/settings`);
    await page.screenshot({ path: `${OUT}/1440-settings.png` });

    await page.goto(`/sites/${RIVERTON}/submissions`);
    await page.screenshot({ path: `${OUT}/1440-clients.png` });
  });

  test("mobile settings", async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await signInSam(page);
    await page.goto(`/sites/${RIVERTON}/settings`);
    await page.screenshot({ path: `${OUT}/393-settings.png` });
  });
});
