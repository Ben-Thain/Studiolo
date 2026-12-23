import { expect, test } from "@playwright/test";
import {
  clientLinkOpensCount,
  createClientLinkInDialog,
  goClientLinksSettings,
  publishStillSite,
  signIn,
  tokenFromClientUrl,
  uniqueEmail,
  visitorContext,
} from "./client-links-helpers";

async function fillPasswordField(page: import("@playwright/test").Page) {
  const pwd = page
    .getByRole("dialog")
    .getByRole("textbox", { name: "Password" });
  await pwd.click();
  await pwd.fill("");
  await pwd.pressSequentially("correct-horse", { delay: 20 });
}

test("password-protected sites gate client links until unlock, then count opens", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-gate"));
  const { siteId, slug } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, {
    name: "Gated",
    dismissReady: false,
  });
  if (!href) throw new Error("expected link");
  await page.keyboard.press("Escape");
  const path = new URL(href).pathname;

  await page.goto(`/sites/${siteId}/settings`);
  await page
    .getByRole("switch", { name: "Require a password to view this site" })
    .click();
  await fillPasswordField(page);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Turn on" })
    .click();
  await expect(page.getByRole("status").getByText("Password on")).toBeVisible();

  const visitor = await visitorContext(browser);
  const guest = await visitor.newPage();
  await guest.goto(path);
  await expect(
    guest.getByText("This site is private. Enter the password to view it."),
  ).toBeVisible();
  await expect(guest.getByText("For Gated")).toHaveCount(0);

  const unlock = await visitor.request.post("/api/gate", {
    data: { slug, password: "correct-horse", next: path },
    maxRedirects: 0,
  });
  expect(unlock.status()).toBe(303);
  await guest.goto(path);
  await expect(guest.getByText("For Gated")).toBeVisible({ timeout: 60_000 });
  await guest.reload();
  await expect(guest.getByText("For Gated")).toBeVisible();

  await expect
    .poll(() => clientLinkOpensCount(tokenFromClientUrl(href)), {
      timeout: 60_000,
    })
    .toBe(1);
  await visitor.close();
});

test("turning the password on locks client links on the next visit", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-gate-lock"));
  const { siteId } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, {
    name: "Lock CL",
    dismissReady: false,
  });
  if (!href) throw new Error("expected link");
  await page.keyboard.press("Escape");
  const path = new URL(href).pathname;

  const visitor = await visitorContext(browser);
  const guest = await visitor.newPage();
  await guest.goto(path);
  await expect(guest.getByText("For Lock CL")).toBeVisible();

  await page.goto(`/sites/${siteId}/settings`);
  await page
    .getByRole("switch", { name: "Require a password to view this site" })
    .click();
  await fillPasswordField(page);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Turn on" })
    .click();
  await expect(page.getByRole("status").getByText("Password on")).toBeVisible();

  await guest.goto(path);
  await expect(
    guest.getByText("This site is private. Enter the password to view it."),
  ).toBeVisible();
  await expect(guest.getByText("For Lock CL")).toHaveCount(0);
  await visitor.close();
});
