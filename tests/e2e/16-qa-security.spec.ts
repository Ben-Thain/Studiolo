import { createHmac } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const MOCK = "http://127.0.0.1:54399";
const RIVERTON = "5a000000-0000-4000-8000-000000000011";
const CRON_SECRET = "studiolo-local-e2e-only-cron-secret-001";
const UUID = "[0-9a-f-]{36}";

const E2E_SECRET_SUBSTRINGS = [
  "studiolo-local-e2e-only-cron-secret-001",
  "studiolo-local-e2e-only-gate-secret-001",
  "studiolo-local-e2e-only-ip-hash-salt-001",
  "studiolo-local-e2e-only-jwt-signing-key-0001",
] as const;

function uniqueEmail(tag: string) {
  return `${tag}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}

function uniqueName(base: string) {
  return `${base} ${Math.random().toString(36).slice(2, 7)}`;
}

function localServiceRoleKey() {
  const part = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${part({ alg: "HS256", typ: "JWT" })}.${part({ role: "service_role", iss: "studiolo-e2e" })}`;
  const signature = createHmac(
    "sha256",
    "studiolo-local-e2e-only-jwt-signing-key-0001",
  )
    .update(unsigned)
    .digest("base64url");
  return `${unsigned}.${signature}`;
}

async function signInAs(page: Page, email: string, next = "/sites") {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent(next)}`,
  );
  await expect(page).toHaveURL(next);
}

async function accessTokenFor(
  request: APIRequestContext,
  email: string,
): Promise<string> {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  const res = await request.post(`${MOCK}/auth/v1/verify`, {
    data: { type: "magiclink", token_hash: tokenHash },
  });
  expect(res.ok()).toBeTruthy();
  const json = (await res.json()) as { access_token: string };
  return json.access_token;
}

function walkJsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) out.push(...walkJsFiles(full));
    else if (name.endsWith(".js")) out.push(full);
  }
  return out;
}

test.describe("16 QA and security", () => {
  test("cross-user isolation: app 404 and PostgREST cannot read or modify Sam's site", async ({
    page,
    request,
  }) => {
    const intruder = uniqueEmail("iso-b");
    await signInAs(page, intruder);

    for (const appPath of [
      `/sites/${RIVERTON}`,
      `/sites/${RIVERTON}/editor/${RIVERTON}`,
      `/sites/${RIVERTON}/settings`,
      `/sites/${RIVERTON}/settings/domain`,
    ]) {
      const response = await page.goto(appPath);
      expect(response?.status(), appPath).toBe(404);
    }

    const token = await accessTokenFor(request, intruder);
    const headers = {
      authorization: `Bearer ${token}`,
      apikey: "mock-anon-key",
    };

    const readSites = await request.get(
      `${MOCK}/rest/v1/sites?id=eq.${RIVERTON}&select=id,name`,
      { headers },
    );
    expect(readSites.ok()).toBeTruthy();
    expect(await readSites.json()).toEqual([]);

    const readPages = await request.get(
      `${MOCK}/rest/v1/pages?site_id=eq.${RIVERTON}&select=id`,
      { headers },
    );
    expect(readPages.ok()).toBeTruthy();
    expect(await readPages.json()).toEqual([]);

    const patch = await request.patch(
      `${MOCK}/rest/v1/sites?id=eq.${RIVERTON}`,
      {
        headers: {
          ...headers,
          "content-type": "application/json",
          prefer: "return=representation",
        },
        data: { name: "Hacked by B" },
      },
    );
    const patchBody = patch.ok() ? await patch.json() : null;
    expect(patchBody ?? []).toEqual([]);

    const ownerToken = await accessTokenFor(request, "sam@example.com");
    const ownerRead = await request.get(
      `${MOCK}/rest/v1/sites?id=eq.${RIVERTON}&select=name`,
      {
        headers: {
          authorization: `Bearer ${ownerToken}`,
          apikey: "mock-anon-key",
        },
      },
    );
    const ownerRows = (await ownerRead.json()) as { name: string }[];
    expect(ownerRows[0]?.name).not.toBe("Hacked by B");
  });

  test("auth callback rejects an external open-redirect next", async ({
    page,
  }) => {
    const email = uniqueEmail("open-redirect");
    const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
    await page.goto(
      `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("https://evil.example/phish")}`,
    );
    await expect(page).toHaveURL("/sites");
    await expect(page).not.toHaveURL(/evil\.example/);
  });

  test("cron routes return 401 without a valid CRON_SECRET", async ({
    request,
  }) => {
    for (const route of [
      "/api/cron/domains",
      "/api/cron/purge-sites",
      "/api/cron/cleanup",
    ]) {
      const res = await request.get(`http://127.0.0.1:3000${route}`);
      expect(res.status(), route).toBe(401);
    }
    const bad = await request.get("http://127.0.0.1:3000/api/cron/domains", {
      headers: { authorization: "Bearer wrong-secret" },
    });
    expect(bad.status()).toBe(401);
    const ok = await request.get("http://127.0.0.1:3000/api/cron/domains", {
      headers: { authorization: `Bearer ${CRON_SECRET}` },
    });
    expect(ok.status()).toBe(200);
  });

  test("production client chunks do not embed server-only secret values", () => {
    const staticDir = path.join(process.cwd(), ".next", "static");
    if (!existsSync(staticDir)) {
      test.skip(true, "Run `npm run build` before this spec so .next/static exists.");
    }
    const files = walkJsFiles(staticDir);
    expect(files.length).toBeGreaterThan(0);

    const forbidden = [
      ...E2E_SECRET_SUBSTRINGS,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      process.env.SITE_GATE_SECRET,
      process.env.IP_HASH_SALT,
      process.env.CRON_SECRET,
      process.env.INBOUND_WEBHOOK_SECRET,
      process.env.RESEND_API_KEY,
      localServiceRoleKey(),
    ].filter((value): value is string => typeof value === "string" && value.length >= 8);

    const leaks: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const secret of forbidden) {
        if (text.includes(secret)) {
          leaks.push(`${path.relative(process.cwd(), file)} contains a forbidden substring`);
          break;
        }
      }
    }
    expect(leaks, leaks.join("\n")).toEqual([]);
  });

  test("trial ended does not lock editing, publish, domain setup, or password", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await signInAs(page, uniqueEmail("trial-ended"), "/plan");
    await expect(page.getByText("Trial ended").first()).toBeVisible();

    const name = uniqueName("Trial End House");
    await page.getByRole("link", { name: "Sites" }).first().click();
    await page.getByRole("radio", { name: /Still, Photographer/i }).click();
    await page.getByRole("textbox", { name: "Site name" }).fill(name);
    await page.getByRole("button", { name: "Create site" }).click();
    await expect(page).toHaveURL(new RegExp(`/sites/${UUID}/editor/${UUID}`));

    await expect(page.getByRole("button", { name: "Publish" }).first()).toBeEnabled();
    await expect(page.getByRole("region", { name: /page/i }).first()).toBeVisible();

    const siteId = page.url().match(/\/sites\/([0-9a-f-]{36})/)?.[1];
    if (!siteId) throw new Error(page.url());

    await page.goto(`/sites/${siteId}/settings/domain`);
    await expect(page.getByRole("textbox", { name: "Your domain" })).toBeEnabled();

    await page.goto(`/sites/${siteId}/settings`);
    await expect(
      page.getByRole("switch", {
        name: "Require a password to view this site",
      }),
    ).toBeEnabled();

  });
});