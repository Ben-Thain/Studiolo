import { createHash } from "node:crypto";
import {
  expect,
  type APIRequestContext,
  type Browser,
  type Page,
} from "@playwright/test";
import { CLIENT_COPY } from "../../src/lib/sites/copy";

const E2E_IP_HASH_SALT = "studiolo-local-e2e-only-ip-hash-salt-001";

export const UUID_RE = "[0-9a-f-]{36}";

export const VISITOR_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

export function uniqueEmail(tag: string) {
  return `${tag}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}

export async function signIn(page: Page, email: string, next = "/sites") {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent(next)}`,
  );
  await expect(page).toHaveURL(next);
}

export async function visitorContext(browser: Browser) {
  return browser.newContext({ userAgent: VISITOR_UA });
}

export async function userIdForEmail(email: string) {
  const pg = await import("pg");
  const { e2eDbUrl } = await import("./db");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    const { rows } = await db.query(
      `select id::text from auth.users where email = $1`,
      [email],
    );
    const id = rows[0]?.id;
    if (!id) throw new Error(`no user for ${email}`);
    return id as string;
  } finally {
    await db.end();
  }
}

/** Pre-seed the create-link rate limit bucket at the hourly cap (20). */
export async function seedClientLinkRateLimitAtCap(userId: string) {
  const bucket = createHash("sha256")
    .update(`client-link|${userId}|${E2E_IP_HASH_SALT}`)
    .digest("hex");
  const windowSeconds = 3600;
  const pg = await import("pg");
  const { e2eDbUrl } = await import("./db");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    await db.query(
      `insert into public.rate_limits (bucket, window_start, count)
       values ($1, to_timestamp(floor(extract(epoch from now()) / $2) * $2), 20)
       on conflict (bucket, window_start) do update set count = 20`,
      [bucket, windowSeconds],
    );
  } finally {
    await db.end();
  }
}

export async function publishStillSite(
  page: Page,
  siteName = `CL ${Math.random().toString(36).slice(2, 6)}`,
) {
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page.getByRole("textbox", { name: "Site name" }).fill(siteName);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(
    new RegExp(`/sites/${UUID_RE}/editor/${UUID_RE}`),
    {
      timeout: 60_000,
    },
  );
  await page
    .getByRole("button", { name: "Publish", exact: true })
    .first()
    .click();
  const dialog = page.getByRole("dialog").last();
  const address = await dialog
    .getByRole("textbox", { name: "Live at" })
    .inputValue();
  const slug = address.split("/s/").pop()?.trim();
  if (!slug) throw new Error(`no slug in ${address}`);
  await dialog.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(dialog.getByText("Published just now.")).toBeVisible({
    timeout: 60_000,
  });
  await page.keyboard.press("Escape");
  const siteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
  if (!siteId) throw new Error(page.url());
  return { siteId, slug, siteName };
}

export async function goClientLinksSettings(page: Page, siteId: string) {
  await page.goto(`/sites/${siteId}/settings/client-links`);
}

export type CreateClientLinkOptions = {
  name: string;
  note?: string;
  pinProjectLabel?: string;
  services?: { name: string; line?: string; price: string }[];
  hold?: { text: string; until: string };
  /** Click Done after the ready screen (default true). */
  dismissReady?: boolean;
  /** Expect a rate-limit or other error toast instead of a URL. */
  expectToast?: string;
};

export async function openNewClientLinkDialog(page: Page) {
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15_000 });
  await page.waitForLoadState("domcontentloaded");
  const headerNew = page.getByRole("button", {
    name: new RegExp(CLIENT_COPY.newLink),
  });
  const trigger =
    (await headerNew.count()) > 0
      ? headerNew
      : page.getByRole("button", { name: /Make a link for a client/i }).first();
  await trigger.scrollIntoViewIfNeeded();
  await trigger.click({ force: true });
  const linkDialog = page.getByRole("dialog").last();
  await expect(linkDialog.getByLabel("Who’s it for?")).toBeVisible({
    timeout: 30_000,
  });
  return linkDialog;
}

export async function createClientLinkInDialog(
  page: Page,
  options: CreateClientLinkOptions,
): Promise<string | null> {
  const linkDialog = await openNewClientLinkDialog(page);
  await linkDialog.getByLabel("Who’s it for?").fill(options.name);

  if (options.note !== undefined) {
    await linkDialog
      .getByRole("button")
      .filter({ hasText: CLIENT_COPY.noteRow })
      .click();
    await linkDialog.locator("textarea").first().fill(options.note);
  }

  if (options.pinProjectLabel) {
    await linkDialog
      .getByRole("button")
      .filter({ hasText: CLIENT_COPY.projectRow })
      .click();
    const projectSelect = linkDialog.locator("#client-link-project");
    await expect(
      projectSelect.locator("option", { hasText: options.pinProjectLabel }),
    ).toHaveCount(1, { timeout: 30_000 });
    await projectSelect.selectOption({ label: options.pinProjectLabel });
  }

  if (options.services?.length) {
    await linkDialog
      .getByRole("switch", { name: CLIENT_COPY.pricesRow })
      .click();
    for (let i = 0; i < options.services.length; i += 1) {
      const row = options.services[i]!;
      const nameInputs = linkDialog.getByPlaceholder(CLIENT_COPY.serviceName);
      if (i > 0) {
        await linkDialog
          .getByRole("button", { name: CLIENT_COPY.addService })
          .click();
      }
      await nameInputs.nth(i).fill(row.name);
      if (row.line) {
        await linkDialog
          .getByPlaceholder(CLIENT_COPY.serviceLine)
          .nth(i)
          .fill(row.line);
      }
      await linkDialog
        .locator('input[inputmode="numeric"]')
        .nth(i)
        .fill(row.price);
    }
  }

  if (options.hold) {
    await linkDialog
      .getByRole("button")
      .filter({ hasText: CLIENT_COPY.holdRow })
      .click();
    await linkDialog
      .getByPlaceholder(CLIENT_COPY.holdPlaceholder)
      .fill(options.hold.text);
    await linkDialog.locator('input[type="date"]').fill(options.hold.until);
  }

  await linkDialog.getByRole("button", { name: CLIENT_COPY.create }).click();

  if (options.expectToast) {
    await expect(
      page.getByRole("status").filter({ hasText: options.expectToast }),
    ).toBeVisible({ timeout: 30_000 });
    await page.keyboard.press("Escape").catch(() => undefined);
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15_000 });
    return null;
  }

  let href = "";
  await expect
    .poll(
      async () => {
        href = await linkDialog
          .locator("input[readonly]")
          .inputValue()
          .catch(() => "");
        return href.includes("/c/") ? href : "";
      },
      { timeout: 90_000 },
    )
    .toMatch(/\/c\/[a-z2-7]{16}/);
  expect(href).toMatch(/\/c\/[a-z2-7]{16}/);

  if (options.dismissReady !== false) {
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 15_000 });
  }
  return href;
}

export function tokenFromClientUrl(url: string) {
  const match = url.match(/\/c\/([a-z2-7]{16})/);
  if (!match) throw new Error(url);
  return match[1]!;
}

export async function insertConnectedDomain(siteId: string, host: string) {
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
  } finally {
    await db.end();
  }
  return host;
}

export async function removeConnectedDomain(host: string) {
  const pg = await import("pg");
  const { e2eDbUrl } = await import("./db");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    await db.query(`delete from public.domains where hostname = $1`, [host]);
  } finally {
    await db.end();
  }
}

export async function clientLinkOpensCount(token: string): Promise<number> {
  const pg = await import("pg");
  const { e2eDbUrl } = await import("./db");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    const { rows } = await db.query(
      `select opens_count from public.client_links where token = $1`,
      [token],
    );
    return rows[0]?.opens_count ?? 0;
  } finally {
    await db.end();
  }
}

export async function setClientLinkHoldUntilPast(token: string) {
  const pg = await import("pg");
  const { e2eDbUrl } = await import("./db");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    await db.query(
      `update public.client_links set hold_until = '2020-01-01' where token = $1`,
      [token],
    );
  } finally {
    await db.end();
  }
}

export async function turnOffClientLink(page: Page, name: string) {
  const row = page.getByRole("row").filter({ hasText: name });
  await row
    .getByRole("button", { name: new RegExp(`More actions for ${name}`) })
    .click();
  await page.getByRole("menuitem", { name: CLIENT_COPY.turnOff }).click();
  await expect(page.getByText(CLIENT_COPY.turnedOffToast)).toBeVisible();
}

export async function turnOnClientLink(page: Page, name: string) {
  const row = page.getByRole("row").filter({ hasText: name });
  await row
    .getByRole("button", { name: new RegExp(`More actions for ${name}`) })
    .click();
  await page.getByRole("menuitem", { name: CLIENT_COPY.turnOn }).click();
  await expect(page.getByText(CLIENT_COPY.turnedOn)).toBeVisible();
}

export async function assertClientLinkResponseHeaders(
  request: APIRequestContext,
  path: string,
  extraHeaders?: Record<string, string>,
) {
  for (const method of ["HEAD", "GET"] as const) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const res =
        method === "HEAD"
          ? await request.head(path, { headers: extraHeaders })
          : await request.get(path, { headers: extraHeaders });
      const cache = res.headers()["cache-control"] ?? "";
      expect(cache).toContain("no-store");
      if (cache !== "no-store") {
        expect(cache).toContain("private");
      }
      expect(res.headers()["x-robots-tag"]).toBe(
        "noindex, nofollow, noarchive",
      );
      const hit = res.headers()["x-vercel-cache"];
      if (hit) expect(hit).not.toBe("HIT");
    }
  }
}
