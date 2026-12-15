import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { SYMBOL_SMALL_PATH } from "../../src/components/brand/brand-paths";

function uniqueEmail(tag: string) {
  return `${tag}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}

async function signInAs(page: Page, email: string, next = "/sites") {
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent(next)}`,
  );
  await expect(page).toHaveURL(next);
}

test.describe("brand mark", () => {
  test("app brand static files respond with the right types", async ({
    request,
  }) => {
    const checks: [string, RegExp][] = [
      ["/brand/favicon.ico", /image\/(x-icon|vnd\.microsoft\.icon)/],
      ["/brand/favicon.svg", /image\/svg\+xml/],
      ["/brand/apple-touch-icon.png", /image\/png/],
      ["/brand/og-default.png", /image\/png/],
    ];
    for (const [path, type] of checks) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
      expect(res.headers()["content-type"] ?? "").toMatch(type);
    }
    expect((await request.get("/brand/site.webmanifest")).status()).toBe(200);
  });

  test("login ships app brand metadata and header lockup", async ({ page }) => {
    await page.goto("/login");
    const iconHrefs = await page.$$eval('link[rel="icon"]', (nodes) =>
      nodes.map((node) => (node as HTMLLinkElement).href),
    );
    expect(iconHrefs.some((href) => href.includes("/brand/favicon.svg"))).toBe(
      true,
    );
    expect(iconHrefs.some((href) => href.endsWith("/brand/favicon.ico"))).toBe(
      true,
    );
    const apple = page.locator('link[rel="apple-touch-icon"]');
    await expect(apple).toHaveAttribute("href", "/brand/apple-touch-icon.png");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      "href",
      "/brand/site.webmanifest",
    );
    const homeLink = page.getByRole("link", { name: "Studiolo" });
    await expect(homeLink).toBeVisible();
    await expect(homeLink.locator("svg")).toBeVisible();
  });

  test("tenant host does not serve Studiolo favicon at /favicon.ico", async ({
    request,
  }) => {
    const res = await request.get("/favicon.ico", {
      headers: { Host: "north-light.127.0.0.1:3000" },
    });
    const type = res.headers()["content-type"] ?? "";
    expect(res.status() === 200 && /image\//.test(type)).toBe(false);
  });

  test("live site keeps its own icon and share image", async ({
    page,
    request,
  }) => {
    for (const path of ["/s/north-light", "/s/north-light/contact"]) {
      await page.goto(path);
      const iconHrefs = await page.$$eval('link[rel="icon"]', (nodes) =>
        nodes.map((node) => (node as HTMLLinkElement).href),
      );
      expect(iconHrefs.length).toBeGreaterThan(0);
      for (const href of iconHrefs) {
        expect(href).toMatch(/\/s\/north-light\/icon\?v=/);
        expect(href).not.toMatch(/\/brand\//);
        expect(href).not.toMatch(/favicon\.ico/);
      }
      expect(await page.locator('link[rel="manifest"]').count()).toBe(0);
      expect(await page.locator('link[rel="apple-touch-icon"]').count()).toBe(
        0,
      );
      const og = await page.locator('meta[property="og:image"]').first();
      await expect(og).toHaveAttribute(
        "content",
        /\/s\/north-light\/opengraph-image\?v=/,
      );
    }

    const live = await request.get("/s/north-light");
    const html = await live.text();
    const iconPath =
      html.match(/href="(\/s\/north-light\/icon\?v=[^"]+)"/)?.[1] ??
      html
        .match(/rel="icon"[^>]+href="([^"]+)"/)?.[1]
        ?.replaceAll("&amp;", "&");
    expect(iconPath).toBeTruthy();
    const body = await (await request.get(iconPath!)).text();
    expect(body).not.toContain(SYMBOL_SMALL_PATH);
  });

  test("live site credit shows the decorative mark", async ({ page }) => {
    await page.goto("/s/north-light");
    const credit = page.getByRole("link", { name: "Made with Studiolo" });
    await expect(credit).toBeVisible();
    await expect(credit.locator('svg[aria-hidden="true"]')).toBeVisible();
  });

  test("signed-in app shows the mark in sidebar and mobile header", async ({
    page,
  }) => {
    await signInAs(page, uniqueEmail("brand-shell"));
    await page.setViewportSize({ width: 1440, height: 900 });
    const sidebar = page.getByRole("link", { name: "Studiolo" }).first();
    await expect(sidebar).toBeVisible();
    await expect(sidebar.locator("svg")).toBeVisible();

    await page.setViewportSize({ width: 393, height: 852 });
    const mobile = page
      .locator("header")
      .getByRole("link", { name: "Studiolo" });
    await expect(mobile).toBeVisible();
    await expect(mobile.locator("svg")).toBeVisible();
  });

  test("/login has no axe violations", async ({ page }) => {
    await page.goto("/login");
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test("/sites has no axe violations", async ({ page }) => {
    await signInAs(page, uniqueEmail("axe-brand-sites"));
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test("/s/north-light has no axe violations", async ({ page }) => {
    await page.goto("/s/north-light");
    // Published sites use the canvas shell (no app `<main>`/h1); skip those best-practice rules.
    const results = await new AxeBuilder({ page })
      .disableRules(["landmark-one-main", "page-has-heading-one"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
});
