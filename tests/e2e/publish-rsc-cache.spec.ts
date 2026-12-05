import { expect, test } from "@playwright/test";

test("RSC redirect flights are not publicly cached", async ({ request }) => {
  const res = await request.get("/s/north-light", {
    headers: { RSC: "1" },
    maxRedirects: 0,
  });
  const cache = res.headers()["cache-control"] ?? "";
  expect(cache).not.toContain("s-maxage");
  expect(res.headers()["vercel-cache-tag"]).toBeUndefined();
});
