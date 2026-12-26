import { mkdir } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { ROOM_COPY } from "../../src/lib/sites/copy";
import { CLIENT_COPY } from "../../src/lib/sites/copy";
import {
  publishStillSite,
  signIn,
  uniqueEmail,
  UUID_RE,
} from "./client-links-helpers";

const OUT = "/opt/cursor/artifacts/12d-fix1";

async function seedUnreadMessage(linkId: string) {
  const pg = await import("pg");
  const { e2eDbUrl } = await import("./db");
  const db = new pg.Client({ connectionString: e2eDbUrl() });
  await db.connect();
  try {
    await db.query(
      `insert into public.client_room_messages (
         link_id, author, source, body, verified, delivery_status
       ) values ($1::uuid, 'client', 'email', 'Screenshot unread seed', true, 'received')`,
      [linkId],
    );
  } finally {
    await db.end();
  }
}

test.describe("12d-fix1 screenshots", () => {
  test("capture messages UI and unread pill", async ({ page, browser }) => {
    test.setTimeout(300_000);
    await mkdir(OUT, { recursive: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    const clientEmail = uniqueEmail("clara");
    await signIn(page, uniqueEmail("12dfix1"));
    const { siteId } = await publishStillSite(page, "12d Fix1 Site");

    await page.goto(`/sites/${siteId}/submissions`);
    await page
      .getByRole("button", { name: `+ ${ROOM_COPY.newRoom}` })
      .first()
      .click();
    const dialog = page.getByRole("dialog").last();
    await dialog.getByLabel("Who’s it for?").fill("Linden Ceramics");
    await dialog.getByRole("button", { name: "Project and email" }).click();
    await dialog.getByLabel("Email").fill(clientEmail);
    await dialog.getByRole("button", { name: CLIENT_COPY.create }).click();
    const urlBox = page.getByTestId("client-link-ready-url");
    await expect(urlBox).toBeVisible({ timeout: 30_000 });
    const roomHref =
      (await urlBox.inputValue().catch(() => "")) ||
      (await urlBox.textContent())?.trim() ||
      "";
    await page.getByRole("button", { name: "Done" }).click();
    await page.reload();
    await page.getByRole("link", { name: "Linden Ceramics" }).first().click();
    await expect(page).toHaveURL(
      new RegExp(`/sites/${siteId}/rooms/${UUID_RE}`),
    );
    const linkId = page.url().match(new RegExp(`/rooms/(${UUID_RE})`))?.[1];
    if (!linkId) throw new Error("no link id");

    await page.getByLabel(ROOM_COPY.proposalSummary).fill("Proposal for screens.");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.getByRole("button", { name: ROOM_COPY.stageActive }).click();

    await seedUnreadMessage(linkId);

    await page.goto(`/sites/${siteId}/submissions`);
    await expect(page.getByText(/1 unread/)).toBeVisible({ timeout: 15_000 });
    await page.screenshot({
      path: `${OUT}/1440-clients-unread.png`,
      fullPage: true,
    });

    await page.goto(`/sites/${siteId}/rooms/${linkId}`);
    await expect(page.getByText("Messages (email relay)")).toBeVisible();
    await page.screenshot({
      path: `${OUT}/1440-pro-room-messages.png`,
      fullPage: true,
    });

    if (roomHref) {
      const guest = await browser.newPage();
      await guest.setViewportSize({ width: 1440, height: 900 });
      await guest.goto(roomHref);
      await expect(guest.getByText(ROOM_COPY.messagesClientTitle)).toBeVisible({
        timeout: 30_000,
      });
      await guest.screenshot({
        path: `${OUT}/1440-client-active-messages.png`,
        fullPage: true,
      });
      await guest.close();
    }
  });
});