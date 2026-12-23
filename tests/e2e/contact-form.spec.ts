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
  await signIn(page, uniqueEmail("contact-form"));
  const { siteId, slug } = await publishStillSite(page);

  const guest = await visitorContext(browser);
  const visitor = await guest.newPage();
  await visitor.goto(`/s/${slug}/contact`);

  const legitName = `Enquirer ${Math.random().toString(36).slice(2, 8)}`;
  await visitor.getByLabel("Name").fill(legitName);
  await visitor.getByLabel("Email").fill("visitor@example.com");
  await visitor.getByLabel("Message").fill("Hello from the e2e test.");
  await visitor.waitForTimeout(2100);
  await visitor.getByRole("button", { name: "Send" }).click();
  await expect(visitor.getByText("Sent. Thank you.")).toBeVisible({
    timeout: 30_000,
  });

  const botName = `Bot ${Math.random().toString(36).slice(2, 8)}`;
  await visitor.goto(`/s/${slug}/contact`);
  await visitor.getByLabel("Name").fill(botName);
  await visitor.getByLabel("Email").fill("bot@example.com");
  await visitor.getByLabel("Message").fill("Should not be stored.");
  await visitor.locator('input[name="company"]').fill("Acme Ltd");
  await visitor.waitForTimeout(2100);
  await visitor.getByRole("button", { name: "Send" }).click();
  await expect(visitor.getByText("Sent. Thank you.")).toBeVisible();
  await guest.close();

  await page.goto(`/sites/${siteId}/submissions`);
  await expect(page.getByRole("link", { name: legitName })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByRole("link", { name: botName })).toHaveCount(0);
});
