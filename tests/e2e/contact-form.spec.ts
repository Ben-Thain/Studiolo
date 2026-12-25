import { expect, test } from "@playwright/test";
import {
  publishStillSite,
  signIn,
  uniqueEmail,
  visitorContext,
} from "./client-links-helpers";

test("contact form submit, honeypot and submissions list", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("contact-form"));
  const { siteId, slug } = await publishStillSite(page);

  const contactUrl = `/s/${slug}/contact`;
  await page.setViewportSize({ width: 393, height: 852 });
  const liveForm = page.locator('[data-preview="mobile"]');
  const ownerContact = await page.goto(contactUrl);
  expect(ownerContact?.status()).toBe(200);
  await expect(liveForm.getByLabel("Name")).toBeVisible({ timeout: 60_000 });

  const guest = await visitorContext(browser);
  const visitor = await guest.newPage();
  await visitor.setViewportSize({ width: 393, height: 852 });
  const visitorLive = visitor.locator('[data-preview="mobile"]');
  const visitorContact = await visitor.goto(contactUrl);
  expect(visitorContact?.status()).toBe(200);
  await expect(visitorLive.getByLabel("Name")).toBeVisible({ timeout: 60_000 });

  const legitName = `Enquirer ${Math.random().toString(36).slice(2, 8)}`;
  await visitorLive.getByLabel("Name").fill(legitName);
  await visitorLive.getByLabel("Email").fill("visitor@example.com");
  await visitorLive.getByLabel("Message").fill("Hello from the e2e test.");
  await visitor.waitForTimeout(2100);
  await visitorLive.getByRole("button", { name: "Send" }).click();
  await expect(visitor.getByText("Sent. Thank you.")).toBeVisible({
    timeout: 30_000,
  });

  const botName = `Bot ${Math.random().toString(36).slice(2, 8)}`;
  await visitor.goto(contactUrl);
  await visitorLive.getByLabel("Name").fill(botName);
  await visitorLive.getByLabel("Email").fill("bot@example.com");
  await visitorLive.getByLabel("Message").fill("Should not be stored.");
  await visitorLive.locator('input[name="company"]').fill("Acme Ltd");
  await visitor.waitForTimeout(2100);
  await visitorLive.getByRole("button", { name: "Send" }).click();
  await expect(visitor.getByText("Sent. Thank you.")).toBeVisible();
  await guest.close();

  await page.goto(`/sites/${siteId}/submissions`);
  await expect(page.getByRole("link", { name: legitName })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByRole("link", { name: botName })).toHaveCount(0);
});
