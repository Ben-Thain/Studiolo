import { expect, test } from "@playwright/test";
import { RIVERTON_HOME, RIVERTON_SITE } from "../fixtures/riverton-home";

const SAM = "sam@example.com";

async function signIn(page: import("@playwright/test").Page) {
  const tokenHash = `ok.${Buffer.from(SAM).toString("base64url")}`;
  await page.goto(
    `/auth/callback?token_hash=${tokenHash}&type=magiclink&next=${encodeURIComponent("/sites")}`,
  );
}

test("perf 21 cold routes: landing, auth redirects, editor ask", async ({
  page,
}) => {
  test.setTimeout(120_000);

  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "A stunning personal website, in 5 minutes.",
    }),
  ).toBeVisible();
  await page.goto("/?accountDeleted=1");
  await expect(page.getByText("Your account was deleted.")).toBeVisible();

  await page.goto("/sites");
  await expect(page).toHaveURL(/\/login\?next=/);

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible();

  await signIn(page);
  await page.goto(`/sites/${RIVERTON_SITE}/editor/${RIVERTON_HOME}`);
  await page.getByRole("button", { name: "Ask Bloub" }).click();
  await expect(page.getByRole("form", { name: "Ask Bloub" })).toBeVisible({
    timeout: 30_000,
  });
});