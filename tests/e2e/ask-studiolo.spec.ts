import { expect, test, type Page } from "@playwright/test";
import { RIVERTON_HOME, RIVERTON_SITE } from "../fixtures/riverton-home";

const SAM = "sam@example.com";

async function signInAs(page: Page, email: string) {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

async function openEditor(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/sites/${RIVERTON_SITE}/editor/${RIVERTON_HOME}`);
  await page.getByRole("button", { name: "Ask Bloub" }).click();
  await expect(page.getByRole("form", { name: "Ask Bloub" })).toBeVisible({
    timeout: 30_000,
  });
}

async function seedAskUsage(page: Page, used: number) {
  const res = await page.request.post("/api/e2e/ask-usage", { data: { used } });
  expect(res.ok()).toBeTruthy();
  await page.reload();
}

test.describe("Ask Bloub bar", () => {
  test("editor shows Ask form and streams a shorter edit", async ({ page }) => {
    await signInAs(page, SAM);
    await seedAskUsage(page, 0);
    await openEditor(page);

    const shorter = await page.request.post("/api/ask", {
      data: {
        siteId: RIVERTON_SITE,
        pageId: RIVERTON_HOME,
        view: "desktop",
        request: "make the intro shorter",
        selection: [],
        attachments: [],
      },
    });
    expect(shorter.ok()).toBeTruthy();
    const body = await shorter.text();
    expect(body).toContain('"t":"action"');

    const form = page.getByRole("form", { name: "Ask Bloub" });
    await expect(form).toBeVisible();
    await expect(form.locator("textarea").first()).toBeVisible();
  });

  test("limit dialog and testing override", async ({ page }) => {
    await signInAs(page, SAM);
    await seedAskUsage(page, 20);
    await openEditor(page);

    const form = page.getByRole("form", { name: "Ask Bloub" });
    const input = form.locator("textarea").first();
    await input.click();
    await page.keyboard.type("make warmer");
    await form.getByRole("button", { name: "Send" }).click();

    await expect(
      page.getByRole("dialog", { name: "Daily edit limit reached" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Continue anyway (testing)" }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Continue anyway (testing)" })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Daily edit limit reached" }),
    ).toHaveCount(0);

    const warmer = await page.request.post("/api/ask", {
      data: {
        siteId: RIVERTON_SITE,
        pageId: RIVERTON_HOME,
        view: "desktop",
        request: "make warmer",
        selection: [],
        attachments: [],
        testingOverride: true,
      },
    });
    expect(warmer.ok()).toBeTruthy();
    expect(await warmer.text()).toContain('"t":"action"');
  });

  test("phone Ask tab keeps bar visible", async ({ page }) => {
    await signInAs(page, SAM);
    await seedAskUsage(page, 0);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/sites/${RIVERTON_SITE}/editor/${RIVERTON_HOME}`);
    await page.getByRole("button", { name: "Ask Bloub" }).click();
    await expect(page.getByRole("form", { name: "Ask Bloub" })).toBeVisible();
  });
});