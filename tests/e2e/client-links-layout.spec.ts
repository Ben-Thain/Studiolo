import { expect, test, type Page } from "@playwright/test";
import { listProjects } from "@/lib/client-links/projects";
import { CLIENT_COPY } from "../../src/lib/sites/copy";
import { stillPublishSnapshot } from "../helpers/still-publish-snapshot";
import {
  createClientLinkInDialog,
  goClientLinksSettings,
  insertConnectedDomain,
  publishStillSite,
  removeConnectedDomain,
  signIn,
  tokenFromClientUrl,
  uniqueEmail,
} from "./client-links-helpers";

test.describe.configure({ mode: "serial" });

const PHONE_VIEWPORTS = [
  { width: 393, height: 852 },
  { width: 360, height: 800 },
] as const;

async function assertPhoneListLayout(
  page: Page,
  viewport: (typeof PHONE_VIEWPORTS)[number],
) {
  await page.setViewportSize(viewport);

  const extras = page.getByTestId("client-link-extras").first();
  const extrasBox = await extras.boundingBox();
  expect(extrasBox?.height ?? 0).toBeLessThanOrEqual(40);

  const copy = page.getByTestId("client-link-copy").first();
  const copyBox = await copy.boundingBox();
  expect(copyBox?.width ?? 0).toBeGreaterThanOrEqual(44);
  expect(copyBox?.height ?? 0).toBeGreaterThanOrEqual(44);

  const menu = page.getByTestId("client-link-menu").first();
  const menuBox = await menu.boundingBox();
  expect(menuBox?.width ?? 0).toBeGreaterThanOrEqual(44);
  expect(menuBox?.height ?? 0).toBeGreaterThanOrEqual(44);

  const newLink = page.getByRole("button", {
    name: new RegExp(`^\\+ ${CLIENT_COPY.newLink}$`),
  });
  await expect(newLink.first()).toBeVisible();
  const btnBox = await newLink.first().boundingBox();
  expect(btnBox?.height ?? 0).toBeGreaterThanOrEqual(48);
  expect(btnBox?.width ?? 0).toBeGreaterThanOrEqual(viewport.width - 48);

  const scroll = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scroll.scrollWidth).toBeLessThanOrEqual(scroll.innerWidth);
}

test("phone client links list layout", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-phone-list"));
  const { siteId } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const projectOptions = listProjects(stillPublishSnapshot());
  const pinnedLabel = projectOptions[projectOptions.length - 1]!.label;
  const future = new Date();
  future.setUTCDate(future.getUTCDate() + 14);
  await createClientLinkInDialog(page, {
    name: "Phone List Person",
    note: "A short note for layout.",
    pinProjectLabel: pinnedLabel,
    services: [{ name: "Day rate", price: "900" }],
    hold: {
      text: "Holding a week for you",
      until: future.toISOString().slice(0, 10),
    },
    dismissReady: true,
  });

  for (const viewport of PHONE_VIEWPORTS) {
    await assertPhoneListLayout(page, viewport);
  }
});

test("phone link ready shows the full private URL", async ({ page }) => {
  test.setTimeout(180_000);
  for (const viewport of PHONE_VIEWPORTS) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, uniqueEmail(`cl-ready-${viewport.width}`));
    const { siteId } = await publishStillSite(page);
    await goClientLinksSettings(page, siteId);
    await page.setViewportSize(viewport);
    const href = await createClientLinkInDialog(page, {
      name: "Ready Phone",
      dismissReady: false,
    });
    if (!href) throw new Error("expected link");
    expect(href).toMatch(/\/c\/[a-z2-7]{16}$/);

    const ready = page.getByTestId("client-link-ready-url");
    await expect(ready).toBeVisible();
    const fits = await ready.evaluate((el) => {
      const node = el as HTMLElement;
      return {
        scrollWidth: node.scrollWidth,
        clientWidth: node.clientWidth,
        text: node.textContent ?? (node as HTMLInputElement).value,
      };
    });
    expect(fits.scrollWidth).toBeLessThanOrEqual(fits.clientWidth + 1);
    expect(fits.text).toBe(href);
    void siteId;
  }
});

test("desktop client link services align with the note band", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-services-align"));
  const { siteId } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, {
    name: "Align Client",
    services: [{ name: "Portrait day", price: "450" }],
    dismissReady: true,
  });
  if (!href) throw new Error("expected link");

  const guest = await browser.newPage();
  await guest.setViewportSize({ width: 1440, height: 900 });
  await guest.goto(href);

  const layout = await guest.evaluate(() => {
    const forLabel = [...document.querySelectorAll("p")].find((p) =>
      p.textContent?.startsWith("For "),
    );
    const working = [...document.querySelectorAll("h2")].find((h) =>
      h.textContent?.includes("Working together"),
    );
    const firstRow = document.querySelector("section ul li");
    return {
      forLeft: forLabel?.getBoundingClientRect().left ?? 0,
      workingLeft: working?.getBoundingClientRect().left ?? 0,
      rowWidth: firstRow?.getBoundingClientRect().width ?? 0,
    };
  });
  expect(Math.abs(layout.forLeft - layout.workingLeft)).toBeLessThanOrEqual(1);
  expect(Math.abs(layout.rowWidth - 760)).toBeLessThanOrEqual(1);

  await guest.close();
  void siteId;
});

test("client link canonical uses the connected custom domain", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-canonical"));
  const { siteId, slug } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const href = await createClientLinkInDialog(page, {
    name: "Canonical",
    dismissReady: true,
  });
  if (!href) throw new Error("expected link");
  const token = tokenFromClientUrl(href);
  const host = `cl-canonical-${slug}.example`;
  await insertConnectedDomain(siteId, host);
  try {
    const appHome = await request.get(`/s/${slug}/c/${token}`);
    const appHtml = await appHome.text();
    expect(appHtml).toMatch(
      new RegExp(
        `rel="canonical" href="https://${host.replaceAll(".", "\\.")}/?"`,
      ),
    );

    const customHome = await request.get(`/c/${token}`, {
      headers: { host },
    });
    expect(await customHome.text()).toMatch(
      new RegExp(
        `rel="canonical" href="https://${host.replaceAll(".", "\\.")}/?"`,
      ),
    );

    const about = await request.get(`/c/${token}/about`, { headers: { host } });
    expect(await about.text()).toContain(
      `rel="canonical" href="https://${host}/about"`,
    );
  } finally {
    await removeConnectedDomain(host);
  }
});
