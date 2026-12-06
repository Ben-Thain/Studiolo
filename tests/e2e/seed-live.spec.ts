import { expect, test } from "@playwright/test";

test("seeded live sites resolve from real snapshots", async ({ request }) => {
  const north = await request.get("/s/north-light");
  expect(north.status()).toBe(200);
  expect(await north.text()).toContain(
    "Portraits and weddings in natural light.",
  );

  const riverton = await request.get("/s/riverton-house");
  expect(riverton.status()).toBe(200);
  const html = await riverton.text();
  expect(html).toContain(
    "This site is private. Enter the password to view it.",
  );
  expect(html).not.toContain("Interiors for old houses");
});
