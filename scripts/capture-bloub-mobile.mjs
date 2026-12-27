/**
 * Capture 390×844 Bloub mobile screenshots (requires dev server + e2e auth stack).
 *
 * Usage:
 *   npm run dev   # separate terminal, with .env.local
 *   node scripts/capture-bloub-mobile.mjs
 */
import { chromium, devices } from "@playwright/test";
import { mkdir } from "node:fs/promises";

const OUT = "/opt/cursor/artifacts/bloub-mobile";
const BASE = process.env.CAPTURE_BASE_URL ?? "http://127.0.0.1:3000";
const MOCK = "http://127.0.0.1:54399";

async function signIn(page, email) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const otpRes = await page.request.get(
    `${MOCK}/__otp?email=${encodeURIComponent(email)}`,
  );
  const otp = await otpRes.json();
  const code = `ok.${Buffer.from(email).toString("base64url")}`;
  const link = new URL(otp.redirect_to);
  link.searchParams.set("code", code);
  await page.goto(link.toString());
}

const browser = await chromium.launch();
const context = await browser.newContext({
  ...devices["iPhone 12"],
  viewport: { width: 390, height: 844 },
});
const page = await context.newPage();

await mkdir(OUT, { recursive: true });

const email = `bloub.capture.${Date.now()}@example.com`;
await signIn(page, email);
await page.goto(`${BASE}/sites`);
await page.waitForTimeout(600);
await page.screenshot({ path: `${OUT}/sites-390x844.png`, fullPage: true });

await page.getByLabel(/Bloub/i).first().click({ timeout: 10_000 });
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/bloub-empty-390x844.png`, fullPage: true });

await page.getByRole("textbox").first().fill("hi");
await page.getByRole("button", { name: /send/i }).click();
await page.waitForTimeout(1200);
await page.screenshot({
  path: `${OUT}/bloub-with-messages-390x844.png`,
  fullPage: true,
});

await page.screenshot({
  path: `${OUT}/bloub-header-390x844.png`,
  clip: { x: 0, y: 0, width: 390, height: 180 },
});

await page.getByLabel(/palette|custom/i).first().click();
await page.waitForTimeout(500);
await page.screenshot({
  path: `${OUT}/bloub-customiser-390x844.png`,
  fullPage: true,
});

await browser.close();
console.log(`Saved screenshots under ${OUT}`);