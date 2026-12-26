import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { CLIENT_COPY, ROOM_COPY, SUBMISSIONS_COPY } from "../../src/lib/sites/copy";
import {
  publishStillSite,
  signIn,
  uniqueEmail,
  visitorContext,
} from "./client-links-helpers";

const OUT = "/opt/cursor/artifacts/12c";

test.describe("12c screenshots", () => {
  test("capture clients hub, pro room, and client stages", async ({
    page,
    browser,
  }) => {
    test.setTimeout(300_000);
    await mkdir(OUT, { recursive: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await signIn(page, uniqueEmail("12cshot"));
    const { siteId } = await publishStillSite(page, "Mercer Studio");
    await page.goto(`/sites/${siteId}/submissions`);
    await expect(
      page.getByRole("heading", { level: 1, name: SUBMISSIONS_COPY.title }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: `+ ${ROOM_COPY.newRoom}` })
      .first()
      .click();
    const dialog = page.getByRole("dialog").last();
    await dialog.getByLabel("Who’s it for?").fill("Linden Ceramics");
    await dialog.getByRole("button", { name: CLIENT_COPY.create }).click();
    const urlBox = page.getByTestId("client-link-ready-url");
    await expect(urlBox).toBeVisible({ timeout: 30_000 });
    const roomUrl =
      (await urlBox.inputValue().catch(() => "")) ||
      (await urlBox.textContent())?.trim() ||
      "";
    if (!roomUrl) throw new Error("missing room url");
    await page.getByRole("button", { name: CLIENT_COPY.done }).click();
    await page.reload();
    await page.screenshot({ path: `${OUT}/1440-clients.png`, fullPage: true });

    await page.getByRole("link", { name: "Linden Ceramics" }).first().click();
    await expect(page.getByRole("heading", { name: "Linden Ceramics" })).toBeVisible();
    await page.getByLabel(ROOM_COPY.proposalSummary).fill(
      "50% deposit to start · Balance on handover",
    );
    await page.getByLabel(ROOM_COPY.price).fill("£4,200");
    await page.getByLabel(ROOM_COPY.referenceNotes).fill("Print deadline: 30 Jan");
    await page.getByRole("button", { name: ROOM_COPY.saveChanges }).click();

    const visitor = await visitorContext(browser);
    const guest = await visitor.newPage();
    await guest.setViewportSize({ width: 1440, height: 900 });
    await guest.goto(roomUrl);
    await expect(guest.getByRole("button", { name: ROOM_COPY.accept })).toBeVisible({
      timeout: 30_000,
    });
    await guest.screenshot({ path: `${OUT}/1440-client-pitch.png`, fullPage: true });

    await page.screenshot({ path: `${OUT}/1440-client-room-pro.png`, fullPage: true });

    await guest.getByRole("button", { name: ROOM_COPY.accept }).click();
    await expect(guest.getByText(ROOM_COPY.proposalAccepted)).toBeVisible({
      timeout: 15_000,
    });

    await page.reload();
    await page.getByRole("button", { name: ROOM_COPY.stageActive }).click();
    const deliverableInput = page.getByPlaceholder(ROOM_COPY.addDeliverable);
    await deliverableInput.fill("Brand Guidelines v2");
    await page.getByRole("button", { name: "Add" }).last().click();
    await expect(page.getByText("Brand Guidelines v2")).toBeVisible({
      timeout: 15_000,
    });

    await guest.goto(roomUrl);
    await expect(guest.getByText("Brand Guidelines v2")).toBeVisible({
      timeout: 30_000,
    });
    await guest.screenshot({ path: `${OUT}/1440-client-active.png`, fullPage: true });

    await page.getByRole("button", { name: ROOM_COPY.stageDone }).click();
    await expect(
      page.getByRole("button", { name: ROOM_COPY.stageActive }),
    ).toBeEnabled({ timeout: 30_000 });
    await guest.goto(roomUrl);
    await expect(guest.getByText(ROOM_COPY.testimonial)).toBeVisible({
      timeout: 30_000,
    });
    await guest.screenshot({ path: `${OUT}/1440-client-done.png`, fullPage: true });

    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto(`/sites/${siteId}/submissions`);
    await page.screenshot({ path: `${OUT}/393-clients.png`, fullPage: true });

    await guest.setViewportSize({ width: 393, height: 852 });
    await guest.goto(roomUrl);
    await guest.screenshot({ path: `${OUT}/393-client-pitch.png`, fullPage: true });

    await guest.close();
    await visitor.close();
  });
});