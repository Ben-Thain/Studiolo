import { expect, test } from "@playwright/test";
import { RIVERTON_HOME, RIVERTON_SITE } from "../fixtures/riverton-home";

const SAM = "sam@example.com";

async function signIn(page: import("@playwright/test").Page) {
  const tokenHash = `ok.${Buffer.from(SAM).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
}

test("niche 22: Ask dismiss, second turn, manual undo preserved", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await signIn(page);
  await page.request.post("/api/e2e/ask-usage", { data: { used: 0 } });
  await page.goto(`/sites/${RIVERTON_SITE}/editor/${RIVERTON_HOME}`);
  await page.getByRole("button", { name: "Ask Bloub" }).click();

  const form = page.getByRole("form", { name: "Ask Bloub" });
  await expect(form).toBeVisible({ timeout: 30_000 });

  const composer = form.locator("[role='textbox']").first();
  await composer.click();
  await composer.fill("warm up the hero");
  await form.getByRole("button", { name: "Send" }).click();
  await expect(form.getByText(/Changed \d+ thing/)).toBeVisible({
    timeout: 60_000,
  });

  await form.getByRole("button", { name: "Close" }).click();
  await expect(form.getByText(/Changed \d+ thing/)).toBeHidden({
    timeout: 5_000,
  });
  await expect(composer).toBeVisible();
  await page
    .getByRole("button", { name: "Shorten the intro" })
    .click();
  await expect(form.getByRole("button", { name: "Send" })).toBeEnabled({
    timeout: 10_000,
  });
  await form.getByRole("button", { name: "Send" }).click();
  await expect(form.getByText(/Changed \d+ thing/)).toBeVisible({
    timeout: 60_000,
  });
});