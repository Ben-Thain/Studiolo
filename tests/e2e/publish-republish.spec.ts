import { expect, test, type Page } from "@playwright/test";

const UUID = "[0-9a-f-]{36}";
const MOCK = "http://127.0.0.1:54399";

function uniqueEmail(tag: string) {
  return `${tag}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}

async function signIn(page: Page, email: string) {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

async function publishFromDialog(page: Page) {
  await page
    .getByRole("button", { name: "Publish", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog").last();
  const address = await dialog
    .getByRole("textbox", { name: "Live at" })
    .inputValue();
  await dialog.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(dialog.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });
  return { dialog, address };
}

test("a changed draft publishes again within 500ms", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("debounce"));
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page.getByRole("textbox", { name: "Site name" }).fill("Debounce Site");
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  const { address } = await publishFromDialog(page);
  const slug = address.split("/s/").pop()?.trim();
  if (!slug) throw new Error(address);
  await page.keyboard.press("Escape");

  const statement = page.locator("[data-element='Statement']").first();
  await statement.dblclick();
  const field = page.locator("textarea").last();
  await field.fill("DEBOUNCE-R31");
  await page
    .getByRole("button", { name: "Publish", exact: true })
    .first()
    .click();
  const again = page.getByRole("dialog").last();
  const republish = again.getByRole("button", { name: "Publish", exact: true });
  await expect(republish).toBeVisible();
  const started = Date.now();
  await republish.click();
  expect(Date.now() - started).toBeLessThan(500);
  await expect(again.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });
  const live = await request.get(`/s/${slug}`);
  expect(live.status()).toBe(200);
  expect(await live.text()).toContain("DEBOUNCE-R31");
});

test("three concurrent publishes of an unchanged draft leave one row and no orphan files", async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  const email = uniqueEmail("race");
  await signIn(page, email);
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page.getByRole("textbox", { name: "Site name" }).fill("Race Site");
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  const siteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  if (!siteId) throw new Error(page.url());
  const seeded = await request.post(
    `${MOCK}/__seed-asset?site=${encodeURIComponent(siteId)}`,
  );
  expect(seeded.ok()).toBeTruthy();

  const editor = page.url();
  await page.reload();
  const page2 = await context.newPage();
  const page3 = await context.newPage();
  await Promise.all([page2.goto(editor), page3.goto(editor)]);
  await Promise.all(
    [page, page2, page3].map(async (item) => {
      await item
        .getByRole("button", { name: "Publish", exact: true })
        .first()
        .click();
      await expect(item.getByRole("dialog")).toBeVisible();
    }),
  );
  await Promise.all(
    [page, page2, page3].map((item) =>
      item
        .getByRole("dialog")
        .getByRole("button", { name: "Publish", exact: true })
        .click(),
    ),
  );
  await Promise.all(
    [page, page2, page3].map((item) =>
      expect(
        item.getByRole("dialog").getByText("Published just now."),
      ).toBeVisible({
        timeout: 60_000,
      }),
    ),
  );

  const pg = await import("pg");
  const { e2eDbUrl } = await import("./db");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    const rows = await db.query<{ id: string }>(
      "select id::text from public.site_publishes where site_id = $1",
      [siteId],
    );
    expect(rows.rows).toHaveLength(1);
    const objects = await request.get(
      `${MOCK}/__objects?prefix=${encodeURIComponent(`${siteId}/published/`)}`,
    );
    expect(objects.ok()).toBeTruthy();
    const names = (await objects.json()) as string[];
    const folders = new Set(
      names.map((name) => name.split("/")[2]).filter(Boolean),
    );
    expect([...folders]).toEqual([rows.rows[0]?.id]);
  } finally {
    await db.end();
    await context.close();
  }
});
