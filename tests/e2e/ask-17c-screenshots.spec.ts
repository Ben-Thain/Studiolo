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

test("17c Ask dock polish screenshots", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page);
  await page.request.post("/api/e2e/ask-usage", { data: { used: 0 } });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/sites/${RIVERTON_SITE}/editor/${RIVERTON_HOME}`);
  await page.getByRole("button", { name: "Ask Bloub" }).click();
  const form = page.getByRole("form", { name: "Ask Bloub" });
  await expect(form).toBeVisible({ timeout: 30_000 });

  const scroll = page.locator("[data-editor-canvas-scroll]");
  if (await scroll.count()) {
    await scroll.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
  } else {
    await page.mouse.wheel(0, 2400);
  }
  await page.screenshot({
    path: `${ART}/17c-ask-dock-scrolled-desktop.png`,
  });

  await scroll.evaluate((el) => {
    el.scrollTop = 0;
  });
  await form.locator("[role='textbox']").first().click();
  const mentionTarget = page
    .locator("[data-editor-canvas-scroll] [data-element-id]")
    .filter({ hasText: "Interiors for old houses" })
    .first();
  await mentionTarget.scrollIntoViewIfNeeded();
  const box = await mentionTarget.boundingBox();
  expect(box).toBeTruthy();
  await page.keyboard.down("Shift");
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.keyboard.up("Shift");
  await expect(form.locator("[data-mention-id]").first()).toBeVisible({
    timeout: 10_000,
  });
  await page.keyboard.type(" shorter");
  await page.screenshot({
    path: `${ART}/17c-ask-mention-chip-desktop.png`,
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
  await expect(form.getByRole("button", { name: "Send" })).toBeEnabled();
  await form.getByRole("button", { name: "Send" }).click();
  await expect(form.getByText(/Changed \d+ thing/)).toBeVisible({
    timeout: 60_000,
  });
  await page.screenshot({
    path: `${ART}/17c-ask-done-checkmark-desktop.png`,
  });

  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(`/sites/${RIVERTON_SITE}`);
  await expect(page.getByRole("navigation", { name: "Site" })).toBeVisible();
  await page.screenshot({ path: `${ART}/17c-ask-tab-mobile.png` });
});