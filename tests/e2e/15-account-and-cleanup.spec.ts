import { mkdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { e2eDbUrl } from "./db";

const OUT = "/opt/cursor/artifacts/15";
const CRON_SECRET = "studiolo-local-e2e-only-cron-secret-001";
const UUID = "[0-9a-f-]{36}";
const MOCK = "http://127.0.0.1:54399";

test.beforeAll(() => {
  mkdirSync(OUT, { recursive: true });
});

function uniqueEmail(tag: string) {
  return `${tag}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}

function uniqueName(base: string) {
  return `${base} ${Math.random().toString(36).slice(2, 7)}`;
}

async function signIn(page: import("@playwright/test").Page, email: string) {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

test("15 account deletion and cron cleanup", async ({ page, request }) => {
  test.setTimeout(240_000);
  const email = uniqueEmail("acct15");
  const name = uniqueName("Purge Yard");
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, email);
  const { siteId } = await createFirstSite(page, name);

  const noAuth = await request.get("http://127.0.0.1:3000/api/cron/purge-sites");
  expect(noAuth.status()).toBe(401);
  const noCleanup = await request.get("http://127.0.0.1:3000/api/cron/cleanup");
  expect(noCleanup.status()).toBe(401);

  const auth = {
    headers: { authorization: `Bearer ${CRON_SECRET}` },
  };
  const purgeOk = await request.get(
    "http://127.0.0.1:3000/api/cron/purge-sites",
    auth,
  );
  expect(purgeOk.status()).toBe(200);
  const cleanupOk = await request.get(
    "http://127.0.0.1:3000/api/cron/cleanup",
    auth,
  );
  expect(cleanupOk.status()).toBe(200);

  const pg = await import("pg");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  const purgeName = uniqueName("Eligible Purge");
  await page.goto("/sites");
  await page.getByRole("button", { name: "New site" }).click();
  await page.getByRole("radio", { name: /Still, Photographer/i }).click();
  await page.getByRole("textbox", { name: "Site name" }).fill(purgeName);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`));
  const purgeSiteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  if (!purgeSiteId) throw new Error(page.url());
  await page.goto("/sites");
  await page.getByRole("button", { name: `Actions for ${purgeName}` }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page
    .getByRole("dialog", { name: `Delete ${purgeName}?` })
    .getByRole("textbox")
    .fill(purgeName);
  await page.getByRole("button", { name: "Delete site" }).click();

  await db.query(
    `update public.sites
     set deleted_at = now() - interval '31 days',
         purge_after = now() - interval '1 day'
     where id = $1`,
    [purgeSiteId],
  );

  const holdName = uniqueName("Hold Purge");
  const holdId = crypto.randomUUID();
  const { rows: owners } = await db.query(
    `select id from auth.users where email = $1`,
    [email],
  );
  const ownerId = owners[0]?.id as string;
  await db.query(
    `insert into public.sites (id, owner_id, name, slug, deleted_at, purge_after)
     values ($1, $2, $3, $4, now() - interval '5 days', now() - interval '1 day')`,
    [holdId, ownerId, holdName, `hold-${Date.now().toString(36)}`],
  );

  const purged = await request.get(
    "http://127.0.0.1:3000/api/cron/purge-sites",
    auth,
  );
  expect(purged.status()).toBe(200);
  const { rows: afterPurge } = await db.query(
    `select id from public.sites where id = any($1::uuid[])`,
    [[purgeSiteId, holdId]],
  );
  expect(afterPurge.map((row) => row.id)).toEqual([holdId]);

  const { rows: slugRow } = await db.query(
    `select slug from public.sites where id = $1`,
    [siteId],
  );
  const publicSlug = slugRow[0]?.slug as string;

  await page.goto("/account");
  await expect(
    page.getByRole("heading", { level: 1, name: "Account" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByText("This deletes your site with its pages, images and submissions"),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Delete account" }),
  ).toBeDisabled();
  await page.screenshot({ path: `${OUT}/1440-delete-account-dialog.png` });
  await dialog.getByRole("textbox").fill(email);
  await dialog.getByRole("button", { name: "Delete account" }).click();
  await expect(page).toHaveURL("/?accountDeleted=1");
  await expect(page.getByText("Your account was deleted.")).toBeVisible();

  const { rows: users } = await db.query(
    `select id from auth.users where email = $1`,
    [email],
  );
  expect(users).toHaveLength(0);

  const { rows: sitesLeft } = await db.query(
    `select id from public.sites where owner_id = $1`,
    [ownerId],
  );
  expect(sitesLeft).toHaveLength(0);

  const objects = await request.get(
    `${MOCK}/__objects?prefix=${encodeURIComponent(siteId)}`,
  );
  expect(objects.ok()).toBeTruthy();
  const body = (await objects.json()) as { paths: string[] };
  expect(body.paths?.length ?? 0).toBe(0);

  const live = await request.get(
    `http://127.0.0.1:3000/s/${publicSlug}`,
  );
  expect(live.status()).toBe(404);

  await db.end();
});

async function createFirstSite(
  page: import("@playwright/test").Page,
  siteName: string,
) {
  await page.getByRole("textbox", { name: "Site name" }).fill(siteName);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}$`));
  const siteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  if (!siteId) throw new Error(page.url());
  return { siteId };
}