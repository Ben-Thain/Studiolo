import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "@playwright/test";

const FIXTURES = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "../fixtures",
);

function uniqueEmail() {
  return `free.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`;
}

async function frames() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

async function signIn(page: Page) {
  const email = uniqueEmail();
  const tokenHash = `ok.${Buffer.from(email).toString("base64url")}`;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
  await expect(page).toHaveURL("/sites");
}

async function createStill(page: Page) {
  await signIn(page);
  await page.getByRole("radio", { name: "Still, Photographer" }).click();
  await page
    .getByRole("textbox", { name: "Site name" })
    .fill(`Free Canvas ${Math.random().toString(36).slice(2, 6)}`);
  await page.getByRole("button", { name: "Create site" }).click();
  await expect(page).toHaveURL(
    /\/sites\/[0-9a-f-]{36}\/editor\/[0-9a-f-]{36}/,
    {
      timeout: 60_000,
    },
  );
  await expect(
    page.getByText("Photographs of the Atlantic coast"),
  ).toBeVisible();
  const gotIt = page.getByRole("button", { name: "Got it" });
  if (await gotIt.isVisible()) await gotIt.click();
}

function elementByName(page: Page, name: string) {
  return page.locator(`[data-element="${name}"]`);
}

async function scaleOf(page: Page) {
  return Number(
    await page.locator("[data-editor-canvas]").getAttribute("data-stage-scale"),
  );
}

async function centreOf(target: Locator) {
  const box = await target.boundingBox();
  if (!box) throw new Error("missing box");
  return { box, x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.describe.configure({ mode: "serial" });

test.describe("free canvas", () => {
  test("drag follows the pointer, then a second drag starts immediately", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await createStill(page);
    const heading = elementByName(page, "Statement");
    await heading.click();
    const before = await heading.boundingBox();
    if (!before) throw new Error("heading box");
    const startX = before.x + 40;
    const startY = before.y + 16;
    const unit = (1440 - 64) / 96;
    const scale = await scaleOf(page);
    await page.keyboard.down("Alt");
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    for (let i = 1; i <= 20; i += 1) {
      await page.mouse.move(startX + i * 6, startY + i * 3);
      await page.evaluate(frames);
      const now = await heading.boundingBox();
      if (!now) throw new Error("lost");
      const drift = Math.hypot(
        now.x - before.x - i * 6,
        now.y - before.y - i * 3,
      );
      expect(drift / scale).toBeLessThanOrEqual(unit / 2 + 0.5);
    }
    const drawn = await heading.boundingBox();
    await page.mouse.up();
    await page.keyboard.up("Alt");
    if (!drawn) throw new Error("landing box");
    await expect
      .poll(async () => {
        const landed = await heading.boundingBox();
        if (!landed) return 999;
        return (
          Math.hypot(landed.x - drawn.x, landed.y - drawn.y) /
          (await scaleOf(page))
        );
      })
      .toBeLessThanOrEqual(1);

    const col = await heading.getAttribute("data-col");
    const again = await centreOf(heading);
    await page.keyboard.down("Alt");
    await page.mouse.move(again.x, again.y);
    await page.mouse.down();
    await page.mouse.move(again.x + 90, again.y + 10, { steps: 6 });
    await page.mouse.up();
    await page.keyboard.up("Alt");
    await expect(heading).not.toHaveAttribute("data-col", col ?? "");
  });

  test("a real photo stays 320px tall and a 60px drag lands on the row", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await createStill(page);
    const image = page
      .locator("[data-element]")
      .filter({ has: page.locator("img") })
      .first();
    await image.click();
    await page
      .locator('input[type="file"]')
      .setInputFiles(path.join(FIXTURES, "photo-1600.jpg"));
    await image.click();
    await page.getByRole("button", { name: "More" }).click();
    const height = page.getByRole("textbox", { name: "H" });
    await height.fill("320");
    await height.blur();
    await expect
      .poll(async () => {
        const box = await image.boundingBox();
        return box ? Math.round(box.height / (await scaleOf(page))) : 0;
      })
      .toBe(320);

    const text = elementByName(page, "About line");
    await text.scrollIntoViewIfNeeded();
    const start = await text.boundingBox();
    if (!start) throw new Error("about line");
    const scale = await scaleOf(page);
    await text.click();
    await page.keyboard.down("Alt");
    await page.mouse.move(start.x + 20, start.y + 12);
    await page.mouse.down();
    await page.mouse.move(start.x + 20, start.y + 12 + 60 * scale, {
      steps: 6,
    });
    await page.evaluate(frames);
    const drawn = await text.boundingBox();
    if (!drawn) throw new Error("about line drawn");
    await page.mouse.up();
    await page.keyboard.up("Alt");
    const after = await text.boundingBox();
    if (!after) throw new Error("about line after");
    expect(Math.abs((after.y - drawn.y) / scale)).toBeLessThanOrEqual(4);
    expect(Math.abs((after.x - drawn.x) / scale)).toBeLessThanOrEqual(7.2);
    expect(Math.abs((after.y - start.y) / scale - 60)).toBeLessThanOrEqual(4.1);
  });

  test("cross-section drop lands where it was drawn", async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    await createStill(page);
    const scale = await scaleOf(page);
    const unit = (1440 - 64) / 96;

    async function dropWithAlt(
      name: string,
      toSection: string,
      target: { x: number; y: number },
      beforeShot: string,
      afterShot: string,
    ) {
      const element = elementByName(page, name);
      await element.scrollIntoViewIfNeeded();
      await element.click();
      const fromSection =
        (await element.evaluate((node) =>
          node.closest("[data-section]")?.getAttribute("data-section"),
        )) ?? "";
      const startBox = await element.boundingBox();
      if (!startBox) throw new Error(`${name} start`);
      const grabX = startBox.x + Math.min(startBox.width - 4, 40);
      const grabY = startBox.y + Math.min(startBox.height - 2, 12);
      await page.keyboard.down("Alt");
      await page.mouse.move(grabX, grabY);
      await page.mouse.down();
      await page.mouse.move(target.x, target.y, { steps: 20 });
      await page.evaluate(frames);
      await expect
        .poll(async () =>
          page
            .locator("[data-drop-target='true']")
            .getAttribute("data-section"),
        )
        .toBe(toSection);
      const drawn = await element.boundingBox();
      if (!drawn) throw new Error(`${name} drawn`);
      await page.screenshot({ path: testInfo.outputPath(beforeShot) });
      await page.mouse.up();
      await page.keyboard.up("Alt");
      await page.evaluate(frames);
      const landed = await element.boundingBox();
      if (!landed) throw new Error(`${name} landed`);
      await page.screenshot({ path: testInfo.outputPath(afterShot) });
      const dyDesign = Math.abs(landed.y - drawn.y) / scale;
      const dxDesign = Math.abs(landed.x - drawn.x) / scale;
      expect(dyDesign).toBeLessThanOrEqual(4);
      expect(dxDesign).toBeLessThanOrEqual(unit / 2 + 0.5);

      await expect(
        page
          .locator(`[data-section="${toSection}"]`)
          .locator(`[data-element="${name}"]`),
      ).toHaveCount(1);
      await page.keyboard.press("Control+z");
      await expect(
        page
          .locator(`[data-section="${fromSection}"]`)
          .locator(`[data-element="${name}"]`),
      ).toHaveCount(1);
      const restored = await element.boundingBox();
      if (!restored) throw new Error(`${name} restored`);
      expect(Math.abs(restored.y - startBox.y) / scale).toBeLessThanOrEqual(4);
      expect(Math.abs(restored.x - startBox.x) / scale).toBeLessThanOrEqual(
        unit / 2 + 0.5,
      );

      return { dyDesign, dxDesign };
    }

    const intro = page.locator('[data-section="Intro"]').first();

    const statement = elementByName(page, "Statement");
    const stmtStart = await statement.boundingBox();
    if (!stmtStart) throw new Error("statement");
    await dropWithAlt(
      "Statement",
      "Work",
      { x: stmtStart.x + 40, y: stmtStart.y + 320 },
      "cross-section-down-before.png",
      "cross-section-down-after.png",
    );

    await intro.scrollIntoViewIfNeeded();
    const introBox = await intro.boundingBox();
    if (!introBox) throw new Error("intro box");
    const caption = elementByName(page, "Caption: Atlantic");
    await caption.scrollIntoViewIfNeeded();
    await dropWithAlt(
      "Caption: Atlantic",
      "Intro",
      {
        x: introBox.x + introBox.width / 2,
        y: introBox.y + introBox.height / 2,
      },
      "cross-section-up-before.png",
      "cross-section-up-after.png",
    );
  });

  test("snapping and a straddling box land where they were drawn", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await createStill(page);
    const scale = await scaleOf(page);
    const half = (1440 - 64) / 96 / 2;

    async function drag(
      name: string,
      by: { x: number; y: number },
      alt: boolean,
    ) {
      const element = elementByName(page, name);
      await element.scrollIntoViewIfNeeded();
      await element.click();
      const start = await element.boundingBox();
      if (!start) throw new Error(`${name} start`);
      const grabX = start.x + Math.min(start.width - 4, 40);
      const grabY = start.y + Math.min(start.height - 2, 12);
      if (alt) await page.keyboard.down("Alt");
      await page.mouse.move(grabX, grabY);
      await page.mouse.down();
      await page.mouse.move(grabX + by.x, grabY + by.y, { steps: 20 });
      await page.evaluate(frames);
      const drawn = await element.boundingBox();
      if (!drawn) throw new Error(`${name} drawn`);
      await page.mouse.up();
      if (alt) await page.keyboard.up("Alt");
      await page.evaluate(frames);
      const landed = await element.boundingBox();
      if (!landed) throw new Error(`${name} landed`);
      const dy = Math.abs(landed.y - drawn.y) / scale;
      const dx = Math.abs(landed.x - drawn.x) / scale;
      expect(dy).toBeLessThanOrEqual(4);
      expect(dx).toBeLessThanOrEqual(half + 0.5);
      const section =
        (await element.evaluate((node) =>
          node.closest("[data-section]")?.getAttribute("data-section"),
        )) ?? "";
      test.info().annotations.push({
        type: "measure",
        description: `${name} alt=${alt} section=${section} dy=${dy.toFixed(2)} dx=${dx.toFixed(2)}`,
      });
      return { dy, dx, section };
    }

    const down = await drag("Statement", { x: 0, y: 320 }, false);
    expect(down.section).toBe("Work");

    const intro = page.locator('[data-section="Intro"]').first();
    await intro.scrollIntoViewIfNeeded();
    const introBox = await intro.boundingBox();
    if (!introBox) throw new Error("intro");
    const caption = elementByName(page, "Caption: Atlantic");
    await caption.scrollIntoViewIfNeeded();
    const capBox = await caption.boundingBox();
    if (!capBox) throw new Error("caption");
    const up = await drag(
      "Caption: Atlantic",
      { x: 0, y: introBox.y + introBox.height / 2 - (capBox.y + 12) },
      false,
    );
    expect(up.section).toBe("Intro");

    const about = elementByName(page, "About line");
    await about.scrollIntoViewIfNeeded();
    const aboutBox = await about.boundingBox();
    if (!aboutBox) throw new Error("about");
    const straddle = await drag("About line", { x: 0, y: 60 * scale }, true);
    expect(straddle.dy).toBeLessThanOrEqual(4);
    await drag("About line", { x: 0, y: 60 * scale }, false);
  });

  test("header reject and down-up drops land where they were drawn", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await createStill(page);
    const scale = await scaleOf(page);

    async function place(name: string) {
      const element = elementByName(page, name);
      return element.evaluate((node) => ({
        section:
          node.closest("[data-section]")?.getAttribute("data-section") ?? "",
        row: node.getAttribute("data-row") ?? "",
        col: node.getAttribute("data-col") ?? "",
      }));
    }

    async function rejectOverHeader(name: string, alt: boolean) {
      const before = await place(name);
      const element = elementByName(page, name);
      const header = page.locator('[data-element="Navigation"]');
      await header.scrollIntoViewIfNeeded();
      await page.evaluate((elementName) => {
        const node = document.querySelector(`[data-element="${elementName}"]`);
        const nav = document.querySelector('[data-element="Navigation"]');
        if (!(node instanceof HTMLElement) || !(nav instanceof HTMLElement))
          return;
        let scroller: HTMLElement | null = node.parentElement;
        while (scroller && scroller.scrollHeight <= scroller.clientHeight + 1) {
          scroller = scroller.parentElement;
        }
        if (!scroller) return;
        const scrollerRect = scroller.getBoundingClientRect();
        const nodeRect = node.getBoundingClientRect();
        const headerRect = nav.getBoundingClientRect();
        const need = nodeRect.bottom - scrollerRect.bottom + 24;
        if (need <= 0) return;
        const headroom = headerRect.top - scrollerRect.top - 72;
        scroller.scrollTop += Math.min(need, Math.max(0, headroom) + need);
      }, name);
      const headerBox = await header.boundingBox();
      const start = await element.boundingBox();
      if (!headerBox || headerBox.y < -32 || headerBox.y > 700) {
        throw new Error(`header offscreen ${headerBox?.y}`);
      }
      if (!start || start.y < 0 || start.y > 860) {
        throw new Error(
          `${name} offscreen start=${JSON.stringify(start)} header=${JSON.stringify(headerBox)}`,
        );
      }
      if (headerBox.height > 160) {
        throw new Error(`header tall ${headerBox.height} startY=${start.y}`);
      }
      const grabX = start.x + Math.min(40, start.width / 2);
      const grabY = start.y + Math.min(12, start.height / 2);
      const pointX = headerBox.x + Math.min(headerBox.width / 2, 120);
      const pointY = headerBox.y + Math.min(20, headerBox.height / 2);
      if (alt) await page.keyboard.down("Alt");
      await page.mouse.move(grabX, grabY);
      await page.mouse.down();
      await page.mouse.move(grabX, grabY - 6);
      await page.evaluate(frames);
      // A real pointer is cancelled when it leaves this short box. Deliver the
      // release position, inside the Header, on the drag's pointer id.
      await page.evaluate(
        ({ x, y, altKey }) => {
          window.dispatchEvent(
            new PointerEvent("pointermove", {
              clientX: x,
              clientY: y,
              pointerId: 1,
              bubbles: true,
              altKey,
            }),
          );
        },
        { x: pointX, y: pointY, altKey: alt },
      );
      await page.evaluate(frames);
      const drawn = await element.boundingBox();
      if (!drawn) throw new Error(`${name} drawn`);
      expect(pointY).toBeGreaterThanOrEqual(headerBox.y);
      expect(pointY).toBeLessThanOrEqual(headerBox.y + headerBox.height);
      await page.mouse.up();
      if (alt) await page.keyboard.up("Alt");
      await page.evaluate(frames);
      const landed = await element.boundingBox();
      if (!landed) throw new Error(`${name} landed`);
      expect(await place(name)).toEqual(before);
      const dx = (drawn.x - landed.x) / scale;
      const dy = (drawn.y - landed.y) / scale;
      test.info().annotations.push({
        type: "measure",
        description: `${name} header alt=${alt} drawn-landed dx=${dx.toFixed(2)} dy=${dy.toFixed(2)}`,
      });
    }

    await rejectOverHeader("Caption: Atlantic", true);
    await rejectOverHeader("Caption: Atlantic", false);

    const statement = elementByName(page, "Statement");
    await statement.scrollIntoViewIfNeeded();
    const beforeStatement = await place("Statement");
    const stmtStart = await statement.boundingBox();
    if (!stmtStart) throw new Error("statement");
    const sx = stmtStart.x + 40;
    const sy = stmtStart.y + 12;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(sx, sy - 200 * scale, { steps: 20 });
    await page.evaluate(frames);
    const upDrawn = await statement.boundingBox();
    if (!upDrawn) throw new Error("statement drawn");
    await page.mouse.up();
    await page.evaluate(frames);
    const upLanded = await statement.boundingBox();
    if (!upLanded) throw new Error("statement landed");
    expect(await place("Statement")).toEqual(beforeStatement);
    test.info().annotations.push({
      type: "measure",
      description: `Statement up 200 drawn-landed dx=${((upDrawn.x - upLanded.x) / scale).toFixed(2)} dy=${((upDrawn.y - upLanded.y) / scale).toFixed(2)}`,
    });

    const introTop = page.locator('[data-section="Intro"]').first();
    await introTop.scrollIntoViewIfNeeded();
    const introTopBox = await introTop.boundingBox();
    if (!introTopBox) throw new Error("intro");
    const pad = await introTop.evaluate(
      (node) => Number.parseFloat(getComputedStyle(node).paddingTop) || 0,
    );
    const overshoot = elementByName(page, "Statement");
    const overStart = await overshoot.boundingBox();
    if (!overStart) throw new Error("statement overshoot");
    const targetTop = introTopBox.y + pad * scale - 10 * scale;
    const ox = overStart.x + 40;
    const oy = overStart.y + 12;
    await page.mouse.move(ox, oy);
    await page.mouse.down();
    await page.mouse.move(ox, oy + (targetTop - overStart.y), { steps: 12 });
    await page.evaluate(frames);
    const overDrawn = await overshoot.boundingBox();
    await page.mouse.up();
    await page.evaluate(frames);
    const overLanded = await overshoot.boundingBox();
    const overPlace = await place("Statement");
    expect(overPlace.section).toBe("Intro");
    expect(overPlace.row).toBe("1");
    if (overDrawn && overLanded) {
      test.info().annotations.push({
        type: "measure",
        description: `Statement overshoot 10 drawn-landed dx=${((overDrawn.x - overLanded.x) / scale).toFixed(2)} dy=${((overDrawn.y - overLanded.y) / scale).toFixed(2)}`,
      });
    }

    await rejectOverHeader("About line", false);

    async function land(
      name: string,
      byY: number,
      alt: boolean,
      label: string,
    ) {
      const element = elementByName(page, name);
      await element.scrollIntoViewIfNeeded();
      const start = await element.boundingBox();
      if (!start) throw new Error(name);
      const x = start.x + 40;
      const y = start.y + 12;
      if (alt) await page.keyboard.down("Alt");
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + byY, { steps: 20 });
      await page.evaluate(frames);
      const drawn = await element.boundingBox();
      if (!drawn) throw new Error(`${label} drawn`);
      await page.mouse.up();
      if (alt) await page.keyboard.up("Alt");
      await page.evaluate(frames);
      const landed = await element.boundingBox();
      if (!landed) throw new Error(`${label} landed`);
      const dx = (drawn.x - landed.x) / scale;
      const dy = (drawn.y - landed.y) / scale;
      expect(Math.abs(dy)).toBeLessThanOrEqual(4);
      expect(Math.abs(dx)).toBeLessThanOrEqual(7.2);
      test.info().annotations.push({
        type: "measure",
        description: `${label} drawn-landed dx=${dx.toFixed(2)} dy=${dy.toFixed(2)}`,
      });
    }

    await land("Statement", 320, false, "down Intro to Work");
    const intro = page.locator('[data-section="Intro"]').first();
    await intro.scrollIntoViewIfNeeded();
    const introBox = await intro.boundingBox();
    if (!introBox) throw new Error("intro");
    const caption = elementByName(page, "Caption: Atlantic");
    await caption.scrollIntoViewIfNeeded();
    const capBox = await caption.boundingBox();
    if (!capBox) throw new Error("caption");
    await land(
      "Caption: Atlantic",
      introBox.y + introBox.height * 0.4 - (capBox.y + 12),
      false,
      "up Work to Intro",
    );
    await land("About line", 60 * scale, true, "About straddle alt");
    await land("About line", 24 * scale, false, "near top of section");
  });

  test("drops into the section under the pointer and undo puts it back", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await createStill(page);
    const intro = page.locator('[data-section="Intro"]').first();
    const work = page.locator('[data-section="Work"]');
    const moving = elementByName(page, "Statement");
    const from = await moving.boundingBox();
    if (!from) throw new Error("statement");
    await page.mouse.move(from.x + 40, from.y + 20);
    await page.mouse.down();
    await page.mouse.move(from.x + 40, from.y + 320, { steps: 20 });
    await page.evaluate(frames);
    const label = await page
      .locator("[data-drop-target='true']")
      .getAttribute("data-section");
    await page.mouse.up();
    await expect(work.locator('[data-element="Statement"]')).toHaveCount(1);
    expect(label).toBe("Work");
    await page.keyboard.press("Control+z");
    await expect(intro.locator('[data-element="Statement"]')).toHaveCount(1);
  });

  test("a selected caption moves when dragged from its centre", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await createStill(page);
    const caption = elementByName(page, "Caption: fog");
    await caption.scrollIntoViewIfNeeded();
    await caption.click();
    const before = await caption.boundingBox();
    if (!before) throw new Error("caption");
    const scale = await scaleOf(page);
    const cx = before.x + before.width / 2;
    const cy = before.y + before.height / 2;
    const rows = await caption.getAttribute("data-rows");
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx, cy + 200 * scale, { steps: 10 });
    await page.mouse.up();
    const after = await caption.boundingBox();
    if (!after) throw new Error("caption after");
    expect(await caption.getAttribute("data-rows")).toBe(rows);
    expect(after.y).toBeGreaterThan(before.y + 40 * scale);
    const handle = caption.locator('[data-handle="se"]');
    const knob = await handle.boundingBox();
    if (!knob) throw new Error("se");
    await page.mouse.move(knob.x + knob.width / 2, knob.y + knob.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      knob.x + knob.width / 2 + 20,
      knob.y + knob.height / 2 + 16,
    );
    await page.mouse.up();
    expect(Number(await caption.getAttribute("data-rows"))).toBeGreaterThan(
      Number(rows),
    );
  });

  test("clicking a handle without moving does not stick the element or add history", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await createStill(page);
    const caption = elementByName(page, "Caption: fog");
    await caption.scrollIntoViewIfNeeded();
    await caption.click();
    const z = Number(
      await caption.evaluate((node) => node.style.zIndex || "1"),
    );
    const handle = caption.locator('[data-handle="se"]');
    const knob = await handle.boundingBox();
    if (!knob) throw new Error("se");
    await page.mouse.move(knob.x + knob.width / 2, knob.y + knob.height / 2);
    await page.mouse.down();
    await page.mouse.up();
    const stuck = await caption.evaluate((node) => ({
      z: node.style.zIndex,
      transform: node.style.transform,
    }));
    expect(stuck.transform).toBe("");
    expect(Number(stuck.z || z)).toBeLessThanOrEqual(z + 1);
    await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
    await expect(page.getByText("Image resized")).toHaveCount(0);
  });

  test("Still site lists Header before page sections on canvas and in Layers", async ({
    page,
  }) => {
    test.setTimeout(60_000);
    await createStill(page);
    const first = page.locator("[data-section]").first();
    await expect(first).toHaveAttribute("data-section", "Header");
    await expect(
      page
        .getByRole("list", { name: "Layers" })
        .locator("li")
        .first()
        .getByText("Header"),
    ).toBeVisible();
  });

  test("alt hides guides, resize shows a size, overlap persists, arrows nudge", async ({
    page,
  }, testInfo) => {
    test.setTimeout(120_000);
    await createStill(page);
    const statement = elementByName(page, "Statement");
    const box = await statement.boundingBox();
    if (!box) throw new Error("statement");
    await statement.click();
    const sectionBox = await page
      .locator('[data-section="Intro"]')
      .first()
      .boundingBox();
    if (!sectionBox) throw new Error("intro");
    const pointerX = sectionBox.x + sectionBox.width / 2 - box.width / 2 + 36;
    const pointerY = sectionBox.y + sectionBox.height / 2 - box.height / 2 + 16;
    await page.mouse.move(box.x + 36, box.y + 16);
    await page.mouse.down();
    await page.mouse.move(pointerX, pointerY, { steps: 12 });
    await page.evaluate(frames);
    await expect
      .poll(async () => page.locator("[data-guide-label='Centre']").count())
      .toBeGreaterThan(0);
    await page.screenshot({ path: testInfo.outputPath("centre-guide.png") });
    await page.keyboard.down("Alt");
    await page.mouse.move(box.x + 70, box.y + 40);
    await page.evaluate(frames);
    await expect(page.locator("[data-drag-guides]")).toBeHidden();
    await page.keyboard.up("Alt");
    await page.mouse.up();

    const image = page
      .locator("[data-element]")
      .filter({ has: page.locator("img") })
      .first();
    await image.evaluate((el) => {
      let scroller: HTMLElement | null = el.parentElement;
      while (scroller && scroller.scrollHeight <= scroller.clientHeight + 1) {
        scroller = scroller.parentElement;
      }
      if (!scroller) return;
      const top =
        el.getBoundingClientRect().top -
        scroller.getBoundingClientRect().top +
        scroller.scrollTop;
      scroller.scrollTop = Math.max(0, top - 180);
    });
    const imageBox = await image.boundingBox();
    if (!imageBox || imageBox.y < 40 || imageBox.y > 640) {
      throw new Error(`image at ${imageBox?.y}`);
    }
    await image.click();
    await page.getByRole("button", { name: "Bring to front" }).click();
    for (const handle of ["nw", "n", "ne", "e", "se", "s", "sw", "w"]) {
      const knob = image.locator(`[data-handle="${handle}"]`);
      const knobBox = await knob.boundingBox();
      if (!knobBox) throw new Error(handle);
      const hx = knobBox.x + knobBox.width / 2;
      const hy = knobBox.y + knobBox.height / 2;
      await page.mouse.move(hx, hy);
      await page.mouse.down();
      await page.mouse.move(
        knobBox.x + knobBox.width / 2 + 20,
        knobBox.y + knobBox.height / 2 + 12,
      );
      await page.evaluate(frames);
      await expect(page.locator("[data-drag-readout]")).toContainText("×");
      if (handle === "se") {
        await page.screenshot({ path: testInfo.outputPath("resize.png") });
      }
      await page.mouse.up();
    }
    await expect(page.getByText("Image resized").last()).toBeVisible();

    const caption = elementByName(page, "Caption: Atlantic");
    await caption.scrollIntoViewIfNeeded();
    const captionAt = await centreOf(caption);
    const photoAt = await centreOf(image);
    await page.keyboard.down("Alt");
    await page.mouse.move(captionAt.x, captionAt.y);
    await page.mouse.down();
    await page.mouse.move(photoAt.x, photoAt.y, { steps: 8 });
    await page.mouse.up();
    await page.keyboard.up("Alt");
    await page.getByRole("button", { name: "Bring to front" }).click();
    await page.screenshot({ path: testInfo.outputPath("overlap.png") });
    const zBefore = await caption.evaluate(
      (node) => getComputedStyle(node).zIndex,
    );
    await page.reload();
    await expect(caption).toBeVisible();
    await caption.click();
    expect(
      await caption.evaluate((node) => getComputedStyle(node).zIndex),
    ).toBe(zBefore);

    await statement.click();
    const startCol = Number(await statement.getAttribute("data-col"));
    await page.keyboard.press("ArrowRight");
    await expect
      .poll(async () => Number(await statement.getAttribute("data-col")))
      .toBe(startCol + 1);
    await page.keyboard.down("Shift");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.up("Shift");
    await expect
      .poll(async () => Number(await statement.getAttribute("data-col")))
      .toBe(startCol + 9);
  });
});
