import { expect, test, type Page } from "@playwright/test";

const UUID = "[0-9a-f-]{36}";

function uniqueEmail(tag: string) {
  return `${tag}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}

function randLabel() {
  return Math.random().toString(36).slice(2, 8);
}

async function signIn(page: Page, email: string) {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

async function createPublishedSite(page: Page) {
  const name = `Domain ${randLabel()}`;
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page.getByRole("textbox", { name: "Site name" }).fill(name);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  await page.getByRole("button", { name: "Publish" }).first().click();
  const dialog = page.getByRole("dialog").last();
  await dialog.getByRole("button", { name: "Publish" }).click();
  await expect(dialog.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });
  await page.keyboard.press("Escape");
  const siteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  if (!siteId) throw new Error(page.url());
  await page.goto(`/sites/${siteId}/settings/domain`);
  return { siteId, name };
}

async function domainsLog(
  request: import("@playwright/test").APIRequestContext,
) {
  const res = await request.get("/api/e2e/domains-log");
  expect(res.status()).toBe(200);
  return (await res.json()) as {
    log: Array<{ method: string; path: string }>;
  };
}

test("server action skew reloads instead of the error page", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("action-skew"));
  await createPublishedSite(page);
  const domain = `skew-${randLabel()}.com`;
  let blockAction = true;
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (
      blockAction &&
      request.method() === "POST" &&
      request.headers()["next-action"]
    ) {
      blockAction = false;
      await route.fulfill({
        status: 404,
        headers: { "x-nextjs-action-not-found": "1" },
        body: "",
      });
      return;
    }
    await route.continue();
  });
  await page.getByRole("textbox", { name: "Your domain" }).fill(domain);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("Studiolo was just updated. Reloading…"),
  ).toBeVisible();
  await page.waitForLoadState("load");
  await expect(page.getByText("Something went wrong")).not.toBeVisible();
  await expect(page.getByRole("textbox", { name: "Your domain" })).toHaveValue(
    domain,
  );
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("Add these records where you bought"),
  ).toBeVisible({ timeout: 30_000 });
});

test("custom domain add, DNS, in-use and normalisation", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("domains"));

  const auditDomain = `${randLabel()}-audit.com`;
  await createPublishedSite(page);
  await page.getByRole("textbox", { name: "Your domain" }).fill(auditDomain);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("Add these records where you bought"),
  ).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.getByRole("cell", { name: "A", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("cell", { name: "76.76.21.21" })).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "CNAME", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "cname.vercel-dns.com" }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByText("Add these records where you bought"),
  ).toBeVisible();

  await page.goto(page.url().replace(/\/settings\/domain.*/, "/settings"));
  await expect(page.getByLabel("Custom domain")).toHaveValue(auditDomain);
  await expect(page.getByText("Pending")).toBeVisible();
  await page
    .getByRole("button", { name: "Publish", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("dialog").locator("[data-publish-row='domain']"),
  ).toContainText("Pending");

  await page.goto(page.url().replace(/\/settings.*/, "/settings/domain"));
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByLabel("Custom domain")).toHaveValue("");
});

test("in-use domain shows the error state", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("in-use"));
  await createPublishedSite(page);
  const taken = `shared-${randLabel()}.com`;
  await page.getByRole("textbox", { name: "Your domain" }).fill(taken);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Add these records")).toBeVisible({
    timeout: 30_000,
  });
  const siteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  await page.goto("/sites");
  await page.getByRole("button", { name: "New site" }).click();
  const dialog = page.getByRole("dialog", { name: "New site" });
  await dialog.getByRole("radio", { name: "Still, Photographer" }).click();
  await dialog.getByRole("textbox", { name: "Site name" }).fill("Second site");
  await dialog.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`));
  const secondId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  await page.goto(`/sites/${secondId}/settings/domain`);
  await page.getByRole("textbox", { name: "Your domain" }).fill(taken);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("This domain is already in use elsewhere."),
  ).toBeVisible();
  void siteId;
});

test("localhost is rejected inline", async ({ page }) => {
  await signIn(page, uniqueEmail("localhost"));
  await createPublishedSite(page);
  await page.getByRole("textbox", { name: "Your domain" }).fill("localhost");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("Enter a domain like example.com."),
  ).toBeVisible();
});

test("HTTPS WWW input normalises through add", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, uniqueEmail("normalise"));
  await createPublishedSite(page);
  const label = randLabel();
  await page
    .getByRole("textbox", { name: "Your domain" })
    .fill(`HTTPS://WWW.Foo-${label}.Example.com/x`);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText(
      `Add these records where you bought foo-${label}.example.com.`,
    ),
  ).toBeVisible({ timeout: 30_000 });
});

test("delete removes pending domain from Vercel dry-run log", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await signIn(page, uniqueEmail("del-domain"));
  const { siteId, name } = await createPublishedSite(page);
  const domain = `detach-${randLabel()}.com`;
  await page.getByRole("textbox", { name: "Your domain" }).fill(domain);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Add these records")).toBeVisible();

  await page.goto(`/sites/${siteId}/settings`);
  await page.getByRole("button", { name: "Delete site" }).click();
  const dialog = page.getByRole("dialog", { name: `Delete ${name}?` });
  await dialog.getByRole("textbox").fill(name);
  await dialog.getByRole("button", { name: "Delete site" }).click();
  await expect(page.getByText(`${name} deleted`)).toBeVisible({
    timeout: 30_000,
  });

  const log = await domainsLog(request);
  const deletes = log.log.filter((entry) => entry.method === "DELETE");
  expect(deletes.map((d) => d.path)).toEqual(
    expect.arrayContaining([
      `/v9/projects/studiolo/domains/www.${domain}`,
      `/v9/projects/studiolo/domains/${domain}`,
    ]),
  );

  const hostStatus = await request.get("/", {
    headers: { host: domain },
  });
  expect(hostStatus.status()).toBe(404);
});

test("domain add rate limits after ten attempts", async ({ page, request }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("domain-rate"));
  await createPublishedSite(page);
  const label = randLabel();
  const domain = `in-use-${label}.com`;
  for (let i = 0; i < 10; i++) {
    await page.getByRole("textbox", { name: "Your domain" }).fill(domain);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(
      page.getByText("This domain is already in use elsewhere."),
    ).toBeVisible();
  }
  await page.getByRole("textbox", { name: "Your domain" }).fill(domain);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("Too many tries. Wait a while and try again."),
  ).toBeVisible();

  const log = await domainsLog(request);
  const posts = log.log.filter((entry) => {
    if (entry.method !== "POST" || !entry.path.includes("/domains")) {
      return false;
    }
    if (entry.path.includes("/verify")) return false;
    const body = (entry as { body?: { name?: string } }).body;
    return body?.name === domain || body?.name === `www.${domain}`;
  });
  expect(posts.length).toBeLessThanOrEqual(10);
});

test("fail-add shows a field error", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, uniqueEmail("fail-add"));
  await createPublishedSite(page);
  const domain = `fail-add-${randLabel()}.com`;
  await page.getByRole("textbox", { name: "Your domain" }).fill(domain);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("Couldn't add this domain. Try again in a minute."),
  ).toBeVisible();
  void domain;
});

test("fail-remove still deletes the site", async ({ page, request }) => {
  test.setTimeout(180_000);
  await signIn(page, uniqueEmail("fail-remove"));
  const { siteId, name } = await createPublishedSite(page);
  const domain = `fail-remove-${randLabel()}.com`;
  await page.getByRole("textbox", { name: "Your domain" }).fill(domain);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.goto(`/sites/${siteId}/settings`);
  await page.getByRole("button", { name: "Delete site" }).click();
  const dialog = page.getByRole("dialog", { name: `Delete ${name}?` });
  await dialog.getByRole("textbox").fill(name);
  await dialog.getByRole("button", { name: "Delete site" }).click();
  await expect(page.getByText(`${name} deleted`)).toBeVisible();
  const log = await domainsLog(request);
  expect(log.log.some((e) => e.path.includes("fail-remove"))).toBe(true);
});
