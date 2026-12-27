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

test("20b light Ask dock screenshots", async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page);
  await page.request.post("/api/e2e/ask-usage", { data: { used: 0 } });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/sites/${RIVERTON_SITE}/editor/${RIVERTON_HOME}`);
  await page.getByRole("button", { name: "Ask Bloub" }).click();
  const form = page.getByRole("form", { name: "Ask Bloub" });
  await expect(form).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Shorten the intro" })).toBeVisible();
  await page.screenshot({ path: `${ART}/20b-ask-resting-desktop.png` });

  const composer = form.locator("[role='textbox']").first();
  await composer.click();
  await composer.fill("warm up the hero");
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${ART}/20b-ask-expanded-desktop.png` });

  await form.getByRole("button", { name: "Send" }).click();
  await expect(form.getByText(/Changed \d+ thing/)).toBeVisible({
    timeout: 60_000,
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${ART}/20b-ask-done-desktop.png` });

  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(`/sites/${RIVERTON_SITE}`);
  await expect(page.getByText("Edit layout & design on desktop.")).toBeVisible();
  await page.screenshot({ path: `${ART}/20b-ask-mobile.png` });
});