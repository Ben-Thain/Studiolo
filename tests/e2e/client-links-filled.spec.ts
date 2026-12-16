import { expect, test } from "@playwright/test";
import { listProjects } from "@/lib/client-links/projects";
import { CLIENT_COPY } from "../../src/lib/sites/copy";
import { stillPublishSnapshot } from "../helpers/still-publish-snapshot";
import {
  createClientLinkInDialog,
  expectClientLinksListText,
  expectPinnedBandImagesFirst,
  goClientLinksSettings,
  publishStillSite,
  setClientLinkHoldUntilPast,
  signIn,
  tokenFromClientUrl,
  uniqueEmail,
  visitorContext,
} from "./client-links-helpers";

test.describe.configure({ mode: "serial" });

test("filled client links show note, pin order, services, and a future hold", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-filled"));
  const { siteId } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);

  const projectOptions = listProjects(stillPublishSnapshot());
  expect(projectOptions.length).toBeGreaterThan(1);
  const pinned = projectOptions[projectOptions.length - 1]!;
  const pinnedLabel = pinned.label;
  const pinnedShort = pinnedLabel.replace(/,.*$/, "").trim();
  const home = stillPublishSnapshot().pages.find((p) => p.isHome)!;
  const pinnedElementName =
    home.elements.find((el) => el.id === pinned.id)?.name ?? pinnedShort;
  const future = new Date();
  future.setUTCDate(future.getUTCDate() + 21);
  const until = future.toISOString().slice(0, 10);

  const href = await createClientLinkInDialog(page, {
    name: "Filled Client",
    note: "Thanks for viewing.",
    pinProjectLabel: pinnedLabel,
    services: [{ name: "Portrait day", price: "450" }],
    hold: { text: "Holding mid-April for you", until },
    dismissReady: true,
  });
  if (!href) throw new Error("expected link");

  const visitor = await visitorContext(browser);
  const guest = await visitor.newPage();
  await guest.goto(href);
  await expect(guest.getByText("Thanks for viewing.")).toBeVisible();
  await expect(
    guest.getByText(/Holding mid-April for you until/),
  ).toBeVisible();
  await expect(guest.getByText(CLIENT_COPY.workingTogether)).toBeVisible();
  await expect(guest.getByText("from £450")).toBeVisible();
  await expectPinnedBandImagesFirst(guest, pinnedElementName);
  await guest.setViewportSize({ width: 393, height: 852 });
  await guest.reload();
  await expectPinnedBandImagesFirst(guest, pinnedElementName);

  await goClientLinksSettings(page, siteId);
  await expectClientLinksListText(
    page,
    new RegExp(`${pinnedShort.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} first`),
  );

  await visitor.close();
});

test("a past hold date hides the hold line but keeps the note", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, uniqueEmail("cl-hold"));
  const { siteId } = await publishStillSite(page);
  await goClientLinksSettings(page, siteId);
  const future = new Date();
  future.setUTCDate(future.getUTCDate() + 7);
  const href = await createClientLinkInDialog(page, {
    name: "Hold Past",
    note: "Still visible note",
    hold: { text: "Old hold copy", until: future.toISOString().slice(0, 10) },
    dismissReady: true,
  });
  if (!href) throw new Error("expected link");
  await setClientLinkHoldUntilPast(tokenFromClientUrl(href));

  const visitor = await visitorContext(browser);
  const guest = await visitor.newPage();
  await guest.goto(href);
  await expect(guest.getByText("Still visible note")).toBeVisible();
  await expect(guest.getByText(/Old hold copy until/)).toHaveCount(0);
  await visitor.close();
});
