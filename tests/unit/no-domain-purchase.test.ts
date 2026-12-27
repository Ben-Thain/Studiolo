import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const srcRoot = path.join(root, "src");

const FORBIDDEN = [
  "/domains/buy",
  "/domains/price",
  "/registrar",
  "/domains/transfer",
  "/renew",
  "buydomain",
  "purchasedomain",
  "stripe",
  "checkout",
] as const;

const ALLOWED_VERCEL_PATHS = new Set([
  "/v10/projects/{x}/domains",
  "/v9/projects/{x}/domains/{x}",
  "/v9/projects/{x}/domains/{x}/verify",
  "/v6/domains/{x}/config",
]);

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry)) out.push(full);
  }
  return out;
}

function normalizeVercelApiPath(raw: string): string {
  return raw
    .replace(/\$\{[^}]*\}/g, "{x}")
    .replace(/\/projects\/[a-z0-9_-]+(?=\/)/gi, "/projects/{x}");
}

describe("no-domain-purchase guard", () => {
  it("forbids purchase, registrar and payment strings under src/", () => {
    const files = walk(srcRoot);
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const lower = source.toLowerCase();
      for (const token of FORBIDDEN) {
        if (
          token === "stripe" &&
          /client-rooms|client-links|client_links|database\.ts|pro-room-workspace|pitch-view|lib\/agent\/tools\/clients/.test(
            file,
          )
        ) {
          continue;
        }
        expect(
          lower,
          `${path.relative(root, file)} must not contain ${token}`,
        ).not.toContain(token);
      }
    }
  });

  it("allows only the four Vercel Domains API path families under src/", () => {
    const files = walk(srcRoot);
    let pathCount = 0;
    for (const file of files) {
      const rel = path.relative(root, file);
      const source = readFileSync(file, "utf8");
      if (source.includes("api.vercel.com")) {
        expect(
          rel.replaceAll("\\", "/"),
          "api.vercel.com must only appear in domains.ts",
        ).toBe("src/lib/vercel/domains.ts");
      }
      for (const match of source.matchAll(/[`"'](\/v\d+\/[^`"'\s?]*)/g)) {
        pathCount += 1;
        const normalized = normalizeVercelApiPath(match[1] ?? "");
        expect(
          ALLOWED_VERCEL_PATHS.has(normalized),
          `${rel} uses disallowed Vercel path ${normalized}`,
        ).toBe(true);
      }
    }
    expect(pathCount).toBeGreaterThanOrEqual(5);
  });
});
