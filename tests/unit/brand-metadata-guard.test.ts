import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const ROOT_MARK_GLOBS = [
  "src/app/icon.tsx",
  "src/app/icon.ts",
  "src/app/apple-icon.tsx",
  "src/app/apple-icon.ts",
  "src/app/manifest.ts",
  "src/app/manifest.webmanifest",
  "src/app/opengraph-image.tsx",
  "src/app/opengraph-image.ts",
  "src/app/twitter-image.tsx",
  "src/app/twitter-image.ts",
];

describe("brand metadata guards", () => {
  it("does not add root file-based metadata routes", () => {
    for (const path of ROOT_MARK_GLOBS) {
      expect(existsSync(path), path).toBe(false);
    }
  });

  it("keeps root layout free of brand icons and share metadata", () => {
    const source = readFileSync("src/app/layout.tsx", "utf8");
    expect(source).not.toMatch(/\bicons\b/);
    expect(source).not.toMatch(/\bmanifest\b/);
    expect(source).not.toMatch(/\bopenGraph\b/);
  });

  it("does not expose a root public favicon that leaks to tenant hosts", () => {
    expect(existsSync("public/favicon.ico")).toBe(false);
  });

  it("does not use ad-hoc Studiolo text logos in shell components", () => {
    for (const file of [
      "src/components/auth/wordmark.tsx",
      "src/components/ui/sidebar.tsx",
      "src/components/home/home-shell.tsx",
    ]) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toMatch(/>\s*Studiolo\s*</);
    }
    const sidebar = readFileSync("src/components/ui/sidebar.tsx", "utf8");
    expect(sidebar).not.toMatch(/SidebarWordmark/);
    expect(
      readFileSync("src/components/home/home-shell.tsx", "utf8"),
    ).not.toMatch(/SidebarWordmark/);
    expect(
      readFileSync("src/app/(dev)/dev/ui/gallery.tsx", "utf8"),
    ).not.toMatch(/SidebarWordmark/);
  });
});
