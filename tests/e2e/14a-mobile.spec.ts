import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";

const SAM = "sam@example.com";
const RIVERTON = "5a000000-0000-4000-8000-000000000011";
const RIVERTON_HOME = "5a000000-0000-4000-8000-000000000021";
const OUT = "/opt/cursor/artifacts/14a";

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

test("14a mobile companion: four tabs, read-only preview, no editor chrome", async ({
  browser,
  page,
}) => {
  test.setTimeout(240_000);
  await signInSam(page);
  await page.setViewportSize({ width: 393, height: 852 });

  await page.goto(`/sites/${RIVERTON}`);
  await expect(
    page.getByRole("navigation", { name: "Site" }).getByRole("link", {
      name: "Preview",
    }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Edit layout & design on desktop.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Layers" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Publish" })).toHaveCount(0);

  const scrollWidth = await page.evaluate(
    () => document.documentElement.scrollWidth,
  );
  expect(scrollWidth).toBeLessThanOrEqual(393);

  await page.screenshot({ path: `${OUT}/393-mobile-preview.png` });

  await page.goto(`/sites/${RIVERTON}/editor/${RIVERTON_HOME}`);
  await expect(page).toHaveURL(`/sites/${RIVERTON}`);

  await page.goto(`/sites/${RIVERTON}/clients`);
  await expect(
    page.getByRole("navigation", { name: "Site" }).getByRole("link", {
      name: "Clients",
    }),
  ).toHaveAttribute("aria-current", "page");

  const desktop = await browser.newPage();
  await desktop.setViewportSize({ width: 1440, height: 900 });
  await signInSam(desktop);
  await desktop.goto(`/sites/${RIVERTON}`);
  await expect(desktop).toHaveURL(
    `/sites/${RIVERTON}/editor/${RIVERTON_HOME}`,
  );
  await expect(
    desktop.getByRole("complementary", { name: "Site" }),
  ).toBeVisible();
  await expect(
    desktop
      .getByRole("navigation", { name: "Site" })
      .getByRole("link", { name: "Editor", exact: true }),
  ).toBeVisible();
  await expect(desktop.locator("[data-layers-slot]")).toBeVisible();
  await desktop.close();
});