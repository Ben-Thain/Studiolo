import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const SAM = "sam@example.com";
const RIVERTON = "5a000000-0000-4000-8000-000000000011";
const RIVERTON_HOME = "5a000000-0000-4000-8000-000000000021";
const OUT = "/opt/cursor/artifacts/12b2-fix1";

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

test("12b2-fix1 editor screenshots", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signInSam(page);
  await page.goto(`/sites/${RIVERTON}/editor/${RIVERTON_HOME}`);
  await expect(page.locator("[data-editor-canvas]")).toBeVisible({
    timeout: 30_000,
  });
  const leftBar = page.locator("[data-editor-toolbar-left]");
  await expect(leftBar.getByRole("button", { name: "Home" })).toBeVisible();
  await page.screenshot({ path: `${OUT}/1440-editor-rest.png` });

  await page.locator("[data-element='Hero image']").click();
  await page.screenshot({ path: `${OUT}/1440-editor-selected.png` });

  await page.getByRole("button", { name: "More" }).click();
  await page.screenshot({ path: `${OUT}/1440-editor-selected-more.png` });
});