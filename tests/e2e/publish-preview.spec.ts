import { expect, test, type Page } from "@playwright/test";

const UUID = "[0-9a-f-]{36}";

function uniqueEmail(tag: string) {
  return `${tag}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}

async function signIn(page: Page, email: string, next = "/sites") {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent(next)}`,
  );
  await expect(page).toHaveURL(next);
}

test("owner preview is 200, shows draft edits, and is private", async ({
  page,
  browser,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const owner = uniqueEmail("preview");
  await signIn(page, owner);
  const name = `Preview ${Math.random().toString(36).slice(2, 6)}`;
  await page.getByRole("textbox", { name: "Site name" }).fill(name);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  const heading = page.getByText("Your heading").first();
  await heading.dblclick();
  const editor = page.locator("textarea").first();
  await editor.fill("Draft line before publish");
  await editor.blur();
  await expect(page.getByText("Saved")).toBeVisible();
  const preview = page.getByRole("link", { name: "Preview", exact: true });
  const [response] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes("/preview/") && res.request().method() === "GET",
    ),
    preview.click(),
  ]);
  expect(response.status()).toBe(200);
  const cache = response.headers()["cache-control"] ?? "";
  // Next.js dev replaces document Cache-Control with "no-store" after middleware.
  // Production (next start) keeps private, no-store from the middleware.
  expect(cache).toContain("no-store");
  if (cache !== "no-store") {
    expect(cache).toContain("private");
  }
  await expect(page.getByText("Draft line before publish")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  );
  await page.getByRole("radio", { name: "Mobile" }).click();
  await expect(page.locator('[data-preview="mobile"]')).toBeVisible();

  const url = new URL(page.url());
  const path = `${url.pathname}${url.search}`;
  const other = await browser.newPage();
  await signIn(other, uniqueEmail("preview-other"), path);
  await expect(
    other.getByRole("heading", { name: "Page not found" }),
  ).toBeVisible();
  await other.close();

  const loggedOut = await browser.newPage();
  await loggedOut.goto(path);
  await expect(loggedOut).toHaveURL(/\/login\?next=/);
  await loggedOut.close();
});
