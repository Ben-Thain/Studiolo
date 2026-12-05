import { describe, expect, it } from "vitest";
import {
  assetHostMatches,
  blockedAssetHeaders,
  publishedAssetHeaders,
  publishedMetaAssetHeaders,
} from "@/lib/publish/asset-cache";

const site = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";

describe("published asset cache", () => {
  it("tags a live asset with the site and keeps it immutable", () => {
    expect(publishedAssetHeaders(site)).toEqual({
      "Cache-Control": "public, max-age=3600",
      "CDN-Cache-Control": "public, max-age=31536000, immutable",
      "Vercel-Cache-Tag": `site:${site}`,
    });
  });

  it("caches generated OG and letter icons immutably with the site tag", () => {
    const immutable = "public, max-age=31536000, immutable";
    expect(publishedMetaAssetHeaders(site)).toEqual({
      "Cache-Control": immutable,
      "CDN-Cache-Control": immutable,
      "Vercel-Cache-Tag": `site:${site}`,
    });
  });

  it("keeps blocked asset responses out of shared caches", () => {
    expect(blockedAssetHeaders()).toEqual({
      "Cache-Control": "private, no-store",
    });
  });

  it("allows an app host and only the resolved site on a tenant host", () => {
    expect(
      assetHostMatches({
        tenantHost: false,
        resolvedSiteId: null,
        publishSiteId: site,
      }),
    ).toBe(true);
    expect(
      assetHostMatches({
        tenantHost: true,
        resolvedSiteId: site,
        publishSiteId: site,
      }),
    ).toBe(true);
    expect(
      assetHostMatches({
        tenantHost: true,
        resolvedSiteId: other,
        publishSiteId: site,
      }),
    ).toBe(false);
    expect(
      assetHostMatches({
        tenantHost: true,
        resolvedSiteId: null,
        publishSiteId: site,
      }),
    ).toBe(false);
  });
});
