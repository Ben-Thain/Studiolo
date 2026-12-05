import { describe, expect, it } from "vitest";
import { parseAssetTransformParams } from "@/lib/publish/asset-transform-params";

function params(input: string) {
  return parseAssetTransformParams(new URLSearchParams(input));
}

describe("parseAssetTransformParams", () => {
  it.each([
    ["", { ok: true, width: null, quality: null }],
    ["w=640&q=75", { ok: true, width: 640, quality: 75 }],
    ["w=1920&q=75", { ok: true, width: 1920, quality: 75 }],
  ] as const)("accepts %s", (query, expected) => {
    expect(params(query)).toEqual(expected);
  });

  it.each([
    "w=1001&q=75",
    "w=99999&q=75",
    "w=-5&q=75",
    "w=abc&q=75",
    "w=640&q=999",
    "w=640&q=50",
    "w=640",
    "q=75",
    "w=640&q=75&x=1",
    "w=1771&q=75",
  ])("rejects %s", (query) => {
    expect(params(query)).toEqual({ ok: false });
  });
});
