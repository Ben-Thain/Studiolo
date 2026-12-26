import { expect, test } from "@playwright/test";
import {
  createClientLinkInDialog,
  goClientLinksSettings,
  publishStillSite,
  signIn,
  tokenFromClientUrl,
  uniqueEmail,
  visitorContext,
} from "./client-links-helpers";
import { e2eDbUrl } from "./db";

async function contactPageId(siteId: string) {
  const pg = await import("pg");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    const { rows } = await db.query(
      `select id::text from public.pages where site_id = $1 and slug = 'contact' limit 1`,
      [siteId],
    );
    const id = rows[0]?.id;
    if (!id) throw new Error("no contact page");
    return id as string;
  } finally {
    await db.end();
  }
}

async function publishFromHeader(page: import("@playwright/test").Page) {
  await page
    .getByRole("button", { name: "Publish", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog").last();
  await dialog.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(dialog.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });
  await page.keyboard.press("Escape");
}

async function submitJson(
  request: import("@playwright/test").APIRequestContext,
  payload: Record<string, unknown>,
) {
  return request.post("/api/forms/submit", {
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    data: payload,
  });
}

test("enquiry workflow: via link, waiting, stale answers, send link prefill", async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(300_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const email = uniqueEmail("enquiry-wf");
  await signIn(page, email);
  const { siteId, slug } = await publishStillSite(page);
  const pageId = await contactPageId(siteId);

  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, {
    name: "Acme Studio",
    dismissReady: false,
  });
  if (!href) throw new Error("expected client link");
  const token = tokenFromClientUrl(href);
  await page.keyboard.press("Escape");

  const guest = await visitorContext(browser);
  const visitor = await guest.newPage();
  await visitor.setViewportSize({ width: 393, height: 852 });
  const live = visitor.locator('[data-preview="mobile"]');
  await visitor.goto(`/s/${slug}/c/${token}/contact`);
  await expect(live.getByLabel("Name")).toBeVisible({ timeout: 60_000 });
  const viaName = `Via Tester ${Math.random().toString(36).slice(2, 6)}`;
  await live.getByLabel("Name").fill(viaName);
  await live.getByLabel("Email").fill("via@example.com");
  await live.getByLabel("Message").fill("Message from the client link.");
  await visitor.waitForTimeout(2100);
  await live.getByRole("button", { name: "Send" }).click();
  await expect(visitor.getByText("Sent. Thank you.")).toBeVisible({
    timeout: 30_000,
  });
  await guest.close();

  await page.goto(`/sites/${siteId}/submissions`);
  await expect(
    page.getByRole("link", { name: new RegExp(viaName) }),
  ).toContainText(/via Acme Studio/i);

  const pg = await import("pg");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  let submissionId: string | null = null;
  try {
    const { rows } = await db.query(
      `select id::text from public.submissions where site_id = $1 and name = $2 order by created_at desc limit 1`,
      [siteId, viaName],
    );
    submissionId = rows[0]?.id ?? null;
    if (!submissionId) throw new Error("submission not found");
    await db.query(
      `update public.submissions set created_at = now() - interval '73 hours', replied_at = null where id = $1`,
      [submissionId],
    );
  } finally {
    await db.end();
  }

  await page.reload();
  await expect(
    page.getByRole("link", { name: new RegExp(viaName) }),
  ).toContainText("Waiting 3 days");

  await page.goto(`/sites/${siteId}/submissions/${submissionId}`);
  await page.getByRole("button", { name: /submission menu/i }).click();
  await page.getByRole("menuitem", { name: "Mark as replied" }).click();
  await expect(page.getByText("Marked as replied")).toBeVisible();
  await page.goto(`/sites/${siteId}/submissions`);
  await expect(
    page.getByRole("link", { name: new RegExp(viaName) }),
  ).toContainText(/Replied/);

  await page.goto(`/sites/${siteId}/submissions/${submissionId}`);
  const senderName = "Maya Okafor";
  {
    const db2 = new pg.Client({ connectionString: e2eDbUrl() });
    await db2.connect();
    await db2.query(`update public.submissions set name = $2 where id = $1`, [
      submissionId,
      senderName,
    ]);
    await db2.end();
  }
  await page.reload();
  await page.getByRole("button", { name: "Send a client link" }).click();
  const linkDialog = page.getByRole("dialog").last();
  const nameField = linkDialog.getByLabel("Who’s it for?");
  await expect(nameField).toHaveValue(senderName);
  const value = await nameField.inputValue();
  await expect(
    nameField.evaluate((el) => (el as HTMLInputElement).selectionStart),
  ).resolves.toBe(value.length);
  await page.keyboard.press("Escape");

  await page.goto(`/sites/${siteId}/settings/contact-form`);
  await page.getByRole("button", { name: "Add a question" }).click();
  await page.locator('input[maxlength="60"]').last().fill("What is the date?");
  await page.getByRole("switch", { name: "Required" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("1 of 2")).toBeVisible();
  await page.reload();
  await expect(page.locator('input[maxlength="60"]').last()).toHaveValue(
    "What is the date?",
  );
  await publishFromHeader(page);

  const staleRes = await submitJson(request, {
    siteId,
    pageId,
    name: "Stale Visitor",
    email: "stale@example.com",
    message: "No new question on my cached page.",
    elapsed: 3000,
    answers: {},
  });
  expect(staleRes.status()).toBe(200);
});
