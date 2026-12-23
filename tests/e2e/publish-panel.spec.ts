import { expect, test, type Page } from "@playwright/test";

const UUID = "[0-9a-f-]{36}";

function uniqueEmail(tag: string) {
  return `${tag}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}

async function openEditor(page: Page) {
  const email = uniqueEmail("panel");
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await page.getByRole("textbox", { name: "Site name" }).fill("Panel Site");
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`));
}

async function expectSheetFits(page: Page) {
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  const box = await sheet.boundingBox();
  expect(box?.width ?? 999).toBeLessThanOrEqual(393);
  await expect(sheet.getByRole("heading")).toHaveCount(1);
  await expect(sheet.getByText("Studiolo address")).toHaveCount(0);
  await expect(
    sheet.getByText(/Last published|Not published yet/),
  ).toBeVisible();
  const domain = await page
    .locator("[data-publish-row='domain']")
    .evaluate(
      (node) =>
        node.parentElement?.parentElement?.getBoundingClientRect().height ?? 0,
    );
  expect(domain).toBe(56);
  await expect(sheet.locator("[data-publish-row='password']")).toHaveCSS(
    "height",
    "56px",
  );
  await expect(
    sheet.getByRole("button", { name: "Publish", exact: true }),
  ).toHaveCSS("height", "48px");
  await expect(sheet.getByRole("textbox", { name: "Live at" })).toHaveCSS(
    "font-size",
    "16px",
  );
  const labelSize = await sheet
    .locator("[data-publish-row='domain']")
    .evaluate((node) => {
      const row = node.parentElement?.parentElement;
      const label = row?.querySelector(":scope > span");
      return label ? getComputedStyle(label).fontSize : "";
    });
  expect(labelSize).toBe("16px");
  const passwordSize = await sheet
    .locator("[data-publish-row='password']")
    .evaluate((node) => {
      const label = node.querySelector(":scope > span");
      return label ? getComputedStyle(label).fontSize : "";
    });
  expect(passwordSize).toBe("16px");
  const liveAt = sheet.getByRole("textbox", { name: "Live at" });
  await expect
    .poll(() =>
      page.evaluate(
        () => document.activeElement?.getAttribute("aria-label") ?? "",
      ),
    )
    .not.toBe("Live at");
  expect(
    await liveAt.evaluate((node) => (node as HTMLInputElement).scrollLeft),
  ).toBe(0);
  await sheet
    .getByRole("button", { name: "Publish", exact: true })
    .click({ trial: true });
  await page.keyboard.press("Escape");
}

test("publish panel matches the published state and the mobile sheet", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openEditor(page);
  await page.getByRole("button", { name: "Publish" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Publish" }).click();
  await expect(dialog.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });
  await expect(dialog.getByText(/is live/)).toBeVisible();
  await expect(dialog.getByText(/^Live at /)).toBeVisible();
  const copy = dialog.getByRole("button", { name: "Copy link" });
  const view = dialog.getByRole("link", { name: "View live" });
  await expect(copy).toBeVisible();
  await expect(view).toHaveAttribute("target", "_blank");
  await expect(view).toHaveAttribute("rel", "noopener");
  const copyBox = await copy.boundingBox();
  const viewBox = await view.boundingBox();
  expect(Math.abs((copyBox?.y ?? 0) - (viewBox?.y ?? 1))).toBeLessThan(2);
  expect(Math.round(copyBox?.height ?? 0)).toBe(32);
  expect(Math.round(viewBox?.height ?? 0)).toBe(32);
  const url = await view.getAttribute("href");
  await copy.click();
  await expect(dialog.getByRole("button", { name: "Copied" })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(url);
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 393, height: 852 });
  await expectSheetFits(page);
  await page.goto(page.url().replace(/\/editor\/[^?]+/, "/pages"));
  await expectSheetFits(page);
  await page.goto(page.url().replace(/\/pages\/?$/, "/settings"));
  await expectSheetFits(page);
});
