import { expect, test } from "@playwright/test";
import { RIVERTON_HOME, RIVERTON_SITE } from "../fixtures/riverton-home";

const SAM = "sam@example.com";
const ART = "/opt/cursor/artifacts";

async function signIn(page: import("@playwright/test").Page) {
  const tokenHash = `ok.${Buffer.from(SAM).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
}

test("26 ask kinetics and dock logic", async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page);
  await page.request.post("/api/e2e/ask-usage", { data: { used: 0 } });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/sites/${RIVERTON_SITE}/editor/${RIVERTON_HOME}`);
  await page.getByRole("button", { name: "Ask Bloub" }).click();
  const form = page.getByRole("form", { name: "Ask Bloub" });
  await expect(form).toBeVisible({ timeout: 30_000 });
  await expect(
    page.getByRole("button", { name: "Shorten the intro" }),
  ).toBeHidden();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${ART}/26-ask-resting.png` });

  const composer = form.locator("[role='textbox']").first();
  await composer.click();
  await expect(
    page.getByRole("button", { name: "Shorten the intro" }),
  ).toBeVisible({ timeout: 5_000 });
  await page.getByRole("button", { name: "Shorten the intro" }).click();
  await expect(composer).not.toBeEmpty({ timeout: 5_000 });

  await page.getByRole("region", { name: /page$/i }).click({ position: { x: 80, y: 120 } });
  await page.keyboard.press("Meta+k");
  await expect(composer).toBeFocused({ timeout: 5_000 });

  await composer.fill("warm up the hero copy");
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${ART}/26-ask-expanded.png` });

  await form.getByRole("button", { name: "Add" }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);

  await form.getByRole("button", { name: "Send" }).click();
  await expect(form.getByText(/Changed \d+ thing/)).toBeVisible({
    timeout: 60_000,
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${ART}/26-ask-done.png` });

  await page.getByRole("radio", { name: "Mobile" }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${ART}/26-ask-mobile.png` });
});