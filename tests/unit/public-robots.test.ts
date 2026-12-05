import { describe, expect, it } from "vitest";
import { robotsTxt, sitemapXml } from "@/lib/publish/public-robots";

const site = {
  siteId: "site",
  slug: "north-light",
  passwordEnabled: false,
  gateVersion: 1,
  canonicalHost: null,
};

describe("public robots and sitemap", () => {
  it("hides the app and a protected site, and lists a public tenant", () => {
    expect(
      robotsTxt({ tenant: false, resolved: null, sitemapUrl: null }),
    ).toContain("Disallow: /sites");
    expect(
      robotsTxt({
        tenant: true,
        resolved: { ...site, passwordEnabled: true },
        sitemapUrl: null,
      }),
    ).toContain("Disallow: /");
    expect(
      robotsTxt({
        tenant: true,
        resolved: site,
        sitemapUrl: "https://north-light.example/sitemap.xml",
      }),
    ).toContain("Sitemap: https://north-light.example/sitemap.xml");
  });

  it("lists only the paths it is given", () => {
    const xml = sitemapXml(["/", "/about"], "https://north-light.example");
    expect(xml).toContain("<loc>https://north-light.example</loc>");
    expect(xml).toContain("<loc>https://north-light.example/about</loc>");
    expect(sitemapXml([], "https://app.example")).not.toContain("<loc>");
  });
});
