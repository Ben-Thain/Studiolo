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

test("17b limit dialog and mobile Ask tab screenshots", async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/sites/${RIVERTON_SITE}/editor/${RIVERTON_HOME}`);
  await expect(page.getByRole("form", { name: "Ask Studiolo" })).toBeVisible({
    timeout: 30_000,
  });

  await page.request.post("/api/e2e/ask-usage", { data: { used: 20 } });
  await page.reload();
  const form = page.getByRole("form", { name: "Ask Studiolo" });
  await form.locator("textarea").fill("make warmer");
  await form.getByRole("button", { name: "Send" }).click();
  await expect(
    page.getByRole("dialog", { name: "Daily edit limit reached" }),
  ).toBeVisible();
  await page.screenshot({ path: `${ART}/17b-ask-limit-dialog-desktop.png` });

  await page.setViewportSize({ width: 393, height: 852 });
  await page.goto(`/sites/${RIVERTON_SITE}/editor/${RIVERTON_HOME}`);
  await page.getByRole("button", { name: "Ask" }).click();
  const mobileForm = page.getByRole("form", { name: "Ask Studiolo" });
  await expect(mobileForm).toBeVisible();
  await mobileForm.locator("textarea").focus();
  const send = mobileForm.getByRole("button", { name: "Send" });
  await expect(send).toBeInViewport();
  await expect(mobileForm.getByRole("button", { name: "Add" })).toBeInViewport();
  await page.screenshot({ path: `${ART}/17b-ask-tab-mobile.png`, fullPage: false });
});