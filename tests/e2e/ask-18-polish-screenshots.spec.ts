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

test("18 visual polish screenshots", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page);
  await page.request.post("/api/e2e/ask-usage", { data: { used: 0 } });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/sites/${RIVERTON_SITE}/editor/${RIVERTON_HOME}`);
  await page.getByRole("button", { name: "Ask Bloub" }).click();
  const form = page.getByRole("form", { name: "Ask Bloub" });
  await expect(form).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Shorten the intro" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tidy this page" })).toHaveCount(0);
  await page.screenshot({
    path: `${ART}/18-polish-editor-desktop.png`,
  });

  await page.goto(`/sites/${RIVERTON_SITE}/editor/${RIVERTON_HOME}`);
  await page.getByRole("button", { name: "Ask Bloub" }).click();
  await page.request.post("/api/e2e/ask-usage", { data: { used: 0 } });
  await page.reload();
  await page.getByRole("button", { name: "Ask Bloub" }).click();
  await expect(form).toBeVisible({ timeout: 30_000 });
  const composer = form.locator("[role='textbox']").first();
  await composer.click();
  await page.keyboard.type("make shorter");
  await form.getByRole("button", { name: "Send" }).click();
  await expect(form.getByText(/Changed \d+ thing/)).toBeVisible({
    timeout: 60_000,
  });
  await page.waitForTimeout(500);
  await page.screenshot({
    path: `${ART}/18-polish-ask-done-desktop.png`,
  });

  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(`/sites/${RIVERTON_SITE}`);
  await expect(page.getByText("Edit layout & design on desktop.")).toBeVisible();
  await expect(page.getByRole("form", { name: "Ask Bloub" })).toHaveCount(0);
  await page.screenshot({ path: `${ART}/18-polish-ask-mobile.png` });
});