import { expect, test, type Page } from "@playwright/test";
import { e2eDbUrl } from "./db";

const UUID = "[0-9a-f-]{36}";
const CRON_SECRET = "studiolo-local-e2e-only-cron-secret-001";

function uniqueEmail(tag: string) {
  return `${tag}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}

function randLabel() {
  return Math.random().toString(36).slice(2, 8);
}

function expiredNoticePattern(domain: string) {
  const escaped = domain.replaceAll(".", "\\.");
  return new RegExp(
    `We removed (www\\.)?${escaped} because it wasn't connected within 7 days`,
  );
}

async function signIn(page: Page, email: string) {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

async function createDraftSite(page: Page) {
  const name = `Domain draft ${randLabel()}`;
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page.getByRole("textbox", { name: "Site name" }).fill(name);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`), {
    timeout: 60_000,
  });
  const siteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  if (!siteId) throw new Error(page.url());
  await page.goto(`/sites/${siteId}/settings/domain`);
  return { siteId, name };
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

async function addDomainToCheckStep(page: Page, domain: string) {
  await page.getByRole("textbox", { name: "Your domain" }).fill(domain);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("Add these records where you bought"),
  ).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "I've added the records" }).click();
  await expect(
    page
      .locator("li[aria-current='step']", { hasText: "Check" })
      .or(page.getByText("Connected", { exact: true })),
  ).toBeVisible({ timeout: 30_000 });
}

async function cronDomains(
  request: import("@playwright/test").APIRequestContext,
  secret?: string,
) {
  return request.get(
    "/api/cron/domains",
    secret ? { headers: { authorization: `Bearer ${secret}` } } : {},
  );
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
    const headers = request.headers();
    const actionHeader = headers["next-action"] ?? headers["Next-Action"];
    if (blockAction && request.method() === "POST" && actionHeader) {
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
  const reloaded = page.waitForEvent("load");
  await page.getByRole("textbox", { name: "Your domain" }).fill(domain);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(
    page.getByText("Studiolo was just updated. Reloading…"),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  await reloaded;
  await expect(
    page.getByText("Studiolo was just updated. Reloading…"),
  ).not.toBeVisible();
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
  await expect(page.getByText("Pending", { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "View DNS records" }).click();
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
  await page.getByRole("button", { name: "View DNS records" }).click();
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

test("connect dry-run path reaches Connected", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("connect"));
  await createPublishedSite(page);
  const domain = `connect-${randLabel()}.com`;
  await addDomainToCheckStep(page, domain);
  await expect(page.getByText("Connected", { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByText("HTTPS is on.")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Back to Settings" }),
  ).toBeVisible();
});

test("default dry-run host stays Pending when DNS is not found yet", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await signIn(page, uniqueEmail("pending-default"));
  await createPublishedSite(page);
  const domain = `pending-${randLabel()}.com`;
  await addDomainToCheckStep(page, domain);
  await expect(page.getByText("Pending", { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.getByText(/Waiting for the TXT record|Looking up your records/),
  ).toHaveCount(1);
  const circle = page.locator('[data-icon="spinner"] circle');
  await expect(circle).toBeVisible();
  const spinnerStyle = await circle.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      transformBox: style.transformBox,
      transformOrigin: style.transformOrigin,
    };
  });
  expect(spinnerStyle.transformBox).toBe("fill-box");
  expect(spinnerStyle.transformOrigin).not.toBe("0px 0px");
  await page.waitForTimeout(5000);
  await expect(
    page.getByText("Not connected", { exact: true }),
  ).not.toBeVisible();
});

test("wrong-dns shows Not connected with Found vs Should be", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await signIn(page, uniqueEmail("wrong-dns"));
  await createPublishedSite(page);
  const domain = `wrong-dns-${randLabel()}.com`;
  await addDomainToCheckStep(page, domain);
  await expect(page.getByText("Not connected", { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.getByText("Your records point somewhere else."),
  ).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Found" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "192.0.2.1" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "76.76.21.21" })).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "elsewhere.example.net" }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "cname.vercel-dns.com" }),
  ).toBeVisible();
});

test("change and remove domain flows", async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page, uniqueEmail("change-remove"));
  const { siteId } = await createPublishedSite(page);
  const domain = `connect-${randLabel()}.com`;
  await addDomainToCheckStep(page, domain);
  await expect(page.getByText("Connected", { exact: true })).toBeVisible({
    timeout: 30_000,
  });

  await page.getByRole("button", { name: "Change domain" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Change domain" })
    .click();
  await expect(page.getByRole("textbox", { name: "Your domain" })).toBeVisible({
    timeout: 30_000,
  });

  const replacement = `connect-${randLabel()}.com`;
  await addDomainToCheckStep(page, replacement);
  await expect(page.getByText("Connected", { exact: true })).toBeVisible({
    timeout: 30_000,
  });

  await page.getByRole("button", { name: "Remove domain" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remove domain" })
    .click();
  await expect(page).toHaveURL(new RegExp(`/sites/${siteId}/settings$`));
  await page.goto(`/sites/${siteId}/settings/domain`);
  await expect(
    page.getByRole("textbox", { name: "Your domain" }),
  ).toBeVisible();
});

test("draft connect shows Back to Settings on Connected", async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page, uniqueEmail("draft-connect-btn"));
  await createDraftSite(page);
  const domain = `connect-${randLabel()}.com`;
  await addDomainToCheckStep(page, domain);
  await expect(page.getByText("Connected", { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.getByRole("link", { name: "Back to Settings" }),
  ).toBeVisible();
});

test("draft site domain copy on pending check", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page, uniqueEmail("draft-domain"));
  const { siteId } = await createDraftSite(page);
  const domain = `${randLabel()}.com`;
  await page.getByRole("textbox", { name: "Your domain" }).fill(domain);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Add these records")).toBeVisible({
    timeout: 30_000,
  });
  await page.goto(`/sites/${siteId}/settings/domain`);
  await expect(page.getByText("Pending", { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await expect(
    page.getByText(
      "This can take a few minutes after you save the DNS changes. You can leave this page; the status stays in Settings.",
    ),
  ).toBeVisible();
});

test("fail-remove-once retries via cron", async ({ page, request }) => {
  test.setTimeout(180_000);
  await signIn(page, uniqueEmail("fail-remove-once"));
  const { siteId } = await createPublishedSite(page);
  const domain = `fail-remove-once-${randLabel()}.com`;
  await addDomainToCheckStep(page, domain);
  await page.getByRole("button", { name: "Remove domain" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remove domain" })
    .click();
  await expect(page).toHaveURL(/\/settings$/);

  const pg = await import("pg");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    await db.query(
      `update public.domain_detachments
       set next_attempt_at = now() - interval '1 minute'
       where site_id = $1 and status = 'pending'`,
      [siteId],
    );
  } finally {
    await db.end();
  }

  const cron = await cronDomains(request, CRON_SECRET);
  expect(cron.status()).toBe(200);
  const log = await domainsLog(request);
  const deletes = log.log.filter(
    (entry) =>
      entry.method === "DELETE" &&
      (entry.path.includes(domain) || entry.path.includes(`www.${domain}`)),
  );
  expect(deletes.length).toBeGreaterThanOrEqual(2);
});

test("cron expires pending domains after seven days", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await signIn(page, uniqueEmail("expire-domain"));
  const { siteId } = await createPublishedSite(page);
  const domain = `expire-${randLabel()}.com`;
  await page.getByRole("textbox", { name: "Your domain" }).fill(domain);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Add these records")).toBeVisible();

  const pg = await import("pg");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    await db.query(
      `update public.domains
       set created_at = now() - interval '8 days'
       where site_id = $1`,
      [siteId],
    );
  } finally {
    await db.end();
  }

  const cron = await cronDomains(request, CRON_SECRET);
  expect(cron.status()).toBe(200);

  await page.goto(`/sites/${siteId}/settings/domain`);
  await expect(page.getByText(expiredNoticePattern(domain))).toBeVisible({
    timeout: 30_000,
  });
  const log = await domainsLog(request);
  expect(
    log.log.some(
      (entry) => entry.method === "DELETE" && entry.path.includes(domain),
    ),
  ).toBe(true);
});

test("cron expires wrong-dns in error after seven days", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await signIn(page, uniqueEmail("expire-wrong-dns"));
  const { siteId } = await createPublishedSite(page);
  const domain = `wrong-dns-${randLabel()}.com`;
  await addDomainToCheckStep(page, domain);
  await expect(page.getByText("Not connected", { exact: true })).toBeVisible({
    timeout: 30_000,
  });

  const pg = await import("pg");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    await db.query(
      `update public.domains
       set created_at = now() - interval '8 days'
       where site_id = $1`,
      [siteId],
    );
  } finally {
    await db.end();
  }

  const cron = await cronDomains(request, CRON_SECRET);
  expect(cron.status()).toBe(200);

  await page.goto(`/sites/${siteId}/settings/domain`);
  await expect(page.getByText(expiredNoticePattern(domain))).toBeVisible({
    timeout: 30_000,
  });
  const log = await domainsLog(request);
  expect(
    log.log.some(
      (entry) => entry.method === "DELETE" && entry.path.includes(domain),
    ),
  ).toBe(true);
});

test("cron does not expire a previously connected domain", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await signIn(page, uniqueEmail("expire-connected"));
  const { siteId } = await createPublishedSite(page);
  const domain = `connect-${randLabel()}.com`;
  await addDomainToCheckStep(page, domain);
  await expect(page.getByText("Connected", { exact: true })).toBeVisible({
    timeout: 30_000,
  });

  const pg = await import("pg");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    await db.query(
      `update public.domains
       set status = 'error', created_at = now() - interval '8 days'
       where site_id = $1`,
      [siteId],
    );
  } finally {
    await db.end();
  }

  const cron = await cronDomains(request, CRON_SECRET);
  expect(cron.status()).toBe(200);

  await page.goto(`/sites/${siteId}/settings/domain`);
  await expect(page.getByText(domain, { exact: true }).first()).toBeVisible();
  const log = await domainsLog(request);
  expect(
    log.log.some(
      (entry) => entry.method === "DELETE" && entry.path.includes(domain),
    ),
  ).toBe(false);

  const pgAfter = await import("pg");
  const dbAfter = new pgAfter.Client({ connectionString: e2eDbUrl() });
  await dbAfter.connect();
  try {
    const domainRow = await dbAfter.query(
      `select 1 from public.domains where site_id = $1`,
      [siteId],
    );
    expect(domainRow.rowCount).toBe(1);
    const detachments = await dbAfter.query(
      `select 1 from public.domain_detachments where site_id = $1`,
      [siteId],
    );
    expect(detachments.rowCount).toBe(0);
  } finally {
    await dbAfter.end();
  }
});

test("expired notice hides after a later domain is removed", async ({
  page,
  request,
}) => {
  test.setTimeout(240_000);
  await signIn(page, uniqueEmail("expire-then-remove"));
  const { siteId } = await createPublishedSite(page);
  const expiredDomain = `expire-${randLabel()}.com`;
  await page.getByRole("textbox", { name: "Your domain" }).fill(expiredDomain);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Add these records")).toBeVisible();

  const pg = await import("pg");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    await db.query(
      `update public.domains set created_at = now() - interval '8 days' where site_id = $1`,
      [siteId],
    );
  } finally {
    await db.end();
  }
  await cronDomains(request, CRON_SECRET);
  await page.goto(`/sites/${siteId}/settings/domain`);
  await expect(page.getByText(expiredNoticePattern(expiredDomain))).toBeVisible(
    { timeout: 30_000 },
  );

  const replacement = `connect-${randLabel()}.com`;
  await page.getByRole("textbox", { name: "Your domain" }).fill(replacement);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Add these records")).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "I've added the records" }).click();
  await expect(page.getByText("Connected", { exact: true })).toBeVisible({
    timeout: 30_000,
  });
  await page.getByRole("button", { name: "Remove domain" }).click();
  const dialog = page.getByRole("dialog", { name: `Remove ${replacement}?` });
  await dialog.getByRole("button", { name: "Remove domain" }).click();
  await page.goto(`/sites/${siteId}/settings/domain`);
  await expect(
    page.getByText(expiredNoticePattern(expiredDomain)),
  ).not.toBeVisible();
});

test("cron route returns 401 without CRON_SECRET", async ({ request }) => {
  expect((await cronDomains(request)).status()).toBe(401);
  expect((await cronDomains(request, "wrong-secret")).status()).toBe(401);
});

test("connected custom host serves the live site", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await signIn(page, uniqueEmail("custom-host"));
  const { siteId, name } = await createPublishedSite(page);
  const domain = `connect-${randLabel()}.com`;
  await addDomainToCheckStep(page, domain);
  await expect(page.getByText("Connected", { exact: true })).toBeVisible({
    timeout: 30_000,
  });

  const live = await request.get("/", { headers: { host: domain } });
  expect(live.status()).toBe(200);
  const html = await live.text();
  expect(html).toContain(name);
  expect(html).not.toContain(`/sites/${siteId}`);
});

test("C1 mobile TXT cells use break-all in DNS table", async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("c1-txt"));
  const { siteId } = await createPublishedSite(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/sites/${siteId}/settings/domain`);
  const domain = `txt-${randLabel()}.com`;
  await page.getByRole("textbox", { name: "Your domain" }).fill(domain);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Add these records")).toBeVisible({
    timeout: 30_000,
  });
  const txtCell = page
    .getByRole("row")
    .filter({ has: page.getByRole("cell", { name: "TXT", exact: true }) })
    .getByRole("cell")
    .nth(2);
  await expect(txtCell).toHaveClass(/break-all/);
});

test("C4 field errors include the alert icon", async ({ page }) => {
  await signIn(page, uniqueEmail("c4-alert"));
  await createPublishedSite(page);
  await page.getByRole("textbox", { name: "Your domain" }).fill("localhost");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator('[data-icon="alert"]')).toBeVisible();
});

test("C5 stepper labels stay on one line on narrow viewports", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("c5-stepper"));
  const { siteId } = await createPublishedSite(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/sites/${siteId}/settings/domain`);
  const nowrap = page
    .locator("ol li span.whitespace-nowrap")
    .filter({ hasText: "DNS records" });
  await expect(nowrap).toBeVisible();
  const wraps = await nowrap.evaluate((node) => {
    const rect = node.getBoundingClientRect();
    return node.scrollWidth > rect.width + 1;
  });
  expect(wraps).toBe(false);
});
