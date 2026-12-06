import { expect, test, type Browser, type Page } from "@playwright/test";
import { GATE_UNLOCKED_HEADER } from "../../src/lib/publish/tenant-host";

const UUID = "[0-9a-f-]{36}";
const LIVE_HEADING = "Photographs of the Atlantic coast";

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

async function freshContext(browser: Browser) {
  return browser.newContext();
}

function passwordFieldInOpenDialog(page: Page) {
  return page.getByRole("dialog").getByRole("textbox", { name: "Password" });
}

async function fillPasswordField(
  field: ReturnType<typeof passwordFieldInOpenDialog>,
  value: string,
) {
  await field.click();
  await field.fill("");
  await field.pressSequentially(value, { delay: 20 });
  await expect(field).toHaveValue(value);
}

async function createPublishAndLock(page: Page, password: string) {
  const name = `Gate ${Math.random().toString(36).slice(2, 6)}`;
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page.getByRole("textbox", { name: "Site name" }).fill(name);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  await page.getByRole("button", { name: "Publish" }).first().click();
  const publishDialog = page.getByRole("dialog").last();
  const address = await publishDialog
    .getByRole("textbox", { name: "Live at" })
    .inputValue();
  const slug = address.split("/s/").pop()?.trim();
  if (!slug) throw new Error(address);
  await publishDialog.getByRole("button", { name: "Publish" }).click();
  await expect(publishDialog.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });
  await page.keyboard.press("Escape");
  await page.goto(page.url().replace(/\/editor\/.*/, "/settings"));
  await page
    .getByRole("switch", { name: "Require a password to view this site" })
    .click();
  const pwd = passwordFieldInOpenDialog(page);
  await expect(pwd).toBeVisible();
  await fillPasswordField(pwd, password);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Turn on" })
    .click();
  await expect(page.getByRole("status").getByText("Password on")).toBeVisible();
  return slug;
}

test("protected sites show the gate, unlock and re-lock after a password change", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("gate"));
  const password = `gate-${Math.random().toString(36).slice(2, 10)}`;
  const slug = await createPublishAndLock(page, password);

  const visitor = await freshContext(browser);
  const guest = await visitor.newPage();
  await guest.goto(`/s/${slug}`);
  await expect(
    guest.getByText("This site is private. Enter the password to view it."),
  ).toBeVisible();
  const lockedHtml = await guest.content();
  expect(lockedHtml).not.toContain(LIVE_HEADING);
  expect(lockedHtml).not.toContain("/api/assets/");

  const unlock = await visitor.request.post("/api/gate", {
    data: { slug, password, next: `/s/${slug}` },
    maxRedirects: 0,
  });
  expect(unlock.status()).toBe(303);
  await guest.goto(`/s/${slug}`);
  await expect(guest.locator("body")).toContainText(LIVE_HEADING, {
    timeout: 60_000,
  });

  const form = page.locator("form");
  const versionBeforeChange = Number(
    await form.getAttribute("data-gate-version"),
  );
  await page.getByRole("button", { name: "Change", exact: true }).click();
  await fillPasswordField(passwordFieldInOpenDialog(page), "new-password");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Turn on" })
    .click();
  await expect(page.getByRole("status").getByText("Password on")).toBeVisible();
  await expect
    .poll(async () => Number(await form.getAttribute("data-gate-version")))
    .toBeGreaterThan(versionBeforeChange);

  const staleUnlock = await visitor.request.post("/api/gate", {
    data: { slug, password, next: `/s/${slug}` },
    maxRedirects: 0,
  });
  expect(staleUnlock.status()).toBe(401);

  const stranger = await freshContext(browser);
  const outside = await stranger.newPage();
  await outside.goto(`/s/${slug}`);
  await expect(
    outside.getByText("This site is private. Enter the password to view it."),
  ).toBeVisible();
  await stranger.close();

  await guest.reload();
  await expect(
    guest.getByText("This site is private. Enter the password to view it."),
  ).toBeVisible();
  await visitor.close();
});

test("protected /p URLs never bypass the gate without a valid cookie", async ({
  page,
  request,
}) => {
  const slug = "riverton-house";
  const leak = "Photographs of the Atlantic";
  const direct = await request.get(`/p/${slug}?_unlocked=1`);
  expect(direct.status()).toBe(404);
  expect(await direct.text()).not.toContain(leak);

  const headered = await request.get(`/p/${slug}?_unlocked=1`, {
    headers: { [GATE_UNLOCKED_HEADER]: "1" },
  });
  expect(headered.status()).toBe(404);
  expect(await headered.text()).not.toContain(leak);

  const rsc = await request.get(`/p/${slug}?_unlocked=1&_rsc=x`, {
    headers: { RSC: "1" },
    maxRedirects: 0,
  });
  expect([307, 404]).toContain(rsc.status());
  const follow =
    rsc.status() === 307
      ? await request.get(rsc.headers()["location"] ?? `/p/${slug}`)
      : rsc;
  expect(follow.status()).toBe(404);
  expect(await follow.text()).not.toContain(leak);
  await expect(page.getByText(leak)).toHaveCount(0);
});

test("the gate form unlocks without showing a wrong-password error", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("form"));
  const password = `gate-${Math.random().toString(36).slice(2, 10)}`;
  const slug = await createPublishAndLock(page, password);

  const visitor = await freshContext(browser);
  const guest = await visitor.newPage();
  await guest.goto(`/s/${slug}`);
  await guest.getByRole("textbox", { name: "Password" }).fill(password);
  await guest.getByRole("button", { name: "View site" }).click();
  await expect(
    guest.getByText("That password isn't right. Try again."),
  ).toHaveCount(0);
  await expect(guest.locator("body")).toContainText(LIVE_HEADING, {
    timeout: 60_000,
  });
  await visitor.close();
});

test("custom-domain visitors can unlock through POST /api/gate", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("custom-gate"));
  const password = `gate-${Math.random().toString(36).slice(2, 10)}`;
  const slug = await createPublishAndLock(page, password);
  const siteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  if (!siteId) throw new Error(page.url());
  const host = `gate-${slug}.example`;
  const pg = await import("pg");
  const { e2eDbUrl } = await import("./db");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    await db.query(
      `insert into public.domains (site_id, hostname, status)
       values ($1, $2, 'connected')`,
      [siteId, host],
    );

    const locked = await request.get("/", { headers: { host } });
    expect(locked.status()).toBe(200);
    expect(await locked.text()).toContain(
      "This site is private. Enter the password to view it.",
    );

    const unlock = await request.post("/api/gate", {
      headers: { host },
      data: { slug, password, next: "/" },
      maxRedirects: 0,
    });
    expect(unlock.status()).toBe(303);
    const setCookie = unlock.headers()["set-cookie"] ?? "";
    expect(setCookie).toContain("sl_gate_");

    const cookies = setCookie
      .split(/,(?=\s*sl_gate_)/)
      .map((part) => part.split(";")[0]?.trim())
      .filter(Boolean)
      .join("; ");
    const home = await request.get("/", {
      headers: { host, cookie: cookies },
    });
    expect(home.status()).toBe(200);
    expect(await home.text()).toContain(LIVE_HEADING);
  } finally {
    await db.query(`delete from public.domains where hostname = $1`, [host]);
    await db.end();
  }
});

test("the gate rate-limits repeated wrong passwords", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("rate"));
  const slug = await createPublishAndLock(
    page,
    `gate-${Math.random().toString(36).slice(2, 10)}`,
  );

  const visitor = await freshContext(browser);
  const guest = await visitor.newPage();
  await guest.goto(`/s/${slug}`);
  const secondOfMinute = Math.floor(Date.now() / 1000) % 60;
  if (secondOfMinute > 50) {
    await guest.waitForTimeout((60 - secondOfMinute) * 1000);
  }
  for (let i = 0; i < 5; i++) {
    const wrong = guest.getByRole("textbox", { name: "Password" });
    await wrong.fill(`wrong-${i}`);
    await guest.getByRole("button", { name: "View site" }).click();
    await expect(
      guest.getByText("That password isn't right. Try again."),
    ).toBeVisible();
  }
  await guest.getByRole("textbox", { name: "Password" }).fill("wrong-again");
  await guest.getByRole("button", { name: "View site" }).click();
  await expect(
    guest.getByText("Too many tries. Wait a minute and try again."),
  ).toBeVisible();
  await visitor.close();
});

test("turning the password on locks other contexts immediately on next start", async ({
  browser,
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("instant"));
  const name = `Lock ${Math.random().toString(36).slice(2, 6)}`;
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page.getByRole("textbox", { name: "Site name" }).fill(name);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  await page.getByRole("button", { name: "Publish" }).first().click();
  const dialog = page.getByRole("dialog").last();
  const address = await dialog
    .getByRole("textbox", { name: "Live at" })
    .inputValue();
  const slug = address.split("/s/").pop()?.trim();
  if (!slug) throw new Error(address);
  await dialog.getByRole("button", { name: "Publish" }).click();
  await expect(dialog.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });
  await page.keyboard.press("Escape");

  const ctxA = await freshContext(browser);
  const a = await ctxA.newPage();
  await a.goto(`/s/${slug}`);
  await expect(a.locator("body")).toContainText(LIVE_HEADING);
  await ctxA.close();

  await page.goto(page.url().replace(/\/editor\/.*/, "/settings"));
  await page
    .getByRole("switch", { name: "Require a password to view this site" })
    .click();
  const password = `gate-${Math.random().toString(36).slice(2, 10)}`;
  await fillPasswordField(passwordFieldInOpenDialog(page), password);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Turn on" })
    .click();
  await expect(page.getByRole("status").getByText("Password on")).toBeVisible();
  await expect(
    page.getByRole("switch", { name: "Require a password to view this site" }),
  ).toBeChecked();

  const ctxB = await freshContext(browser);
  const b = await ctxB.newPage();
  await b.goto(`/s/${slug}`);
  await expect(
    b.getByText("This site is private. Enter the password to view it."),
  ).toBeVisible();

  const ctxA2 = await freshContext(browser);
  const a2 = await ctxA2.newPage();
  await a2.goto(`/s/${slug}`);
  await expect(
    a2.getByText("This site is private. Enter the password to view it."),
  ).toBeVisible();

  await ctxA2.close();
  await ctxB.close();
});
