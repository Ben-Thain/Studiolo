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
  "/v10/projects/{id}/domains",
  "/v9/projects/{id}/domains/{domain}",
  "/v9/projects/{id}/domains/{domain}/verify",
  "/v9/projects/{id}/domains/{domain}",
  "/v6/domains/{domain}/config",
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

function normalizeVercelPath(raw: string): string {
  return raw
    .replace(
      /\/v10\/projects\/[^/]+/g,
      "/v10/projects/{id}",
    )
    .replace(
      /\/v9\/projects\/[^/]+\/domains\/[^/?"'`]+/g,
      "/v9/projects/{id}/domains/{domain}",
    )
    .replace(/\/v6\/domains\/[^/?"'`]+/g, "/v6/domains/{domain}");
}

describe("no-domain-purchase guard", () => {
  it("forbids purchase, registrar and payment strings under src/", () => {
    const files = walk(srcRoot);
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      const lower = source.toLowerCase();
      for (const token of FORBIDDEN) {
        expect(lower, `${path.relative(root, file)} must not contain ${token}`).not.toContain(
          token,
        );
      }
    }
  });

  it("allows only the five Vercel Domains API paths under src/lib/vercel/", () => {
    const vercelDir = path.join(srcRoot, "lib", "vercel");
    let files: string[] = [];
    try {
      files = walk(vercelDir);
    } catch {
      return;
    }
    const paths = new Set<string>();
    const pattern =
      /https:\/\/api\.vercel\.com(\/v\d+\/[^"'`\s)]+)/g;
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      for (const match of source.matchAll(pattern)) {
        const pathOnly = match[1]?.split("?")[0] ?? "";
        paths.add(normalizeVercelPath(pathOnly));
      }
    }
    for (const used of paths) {
      expect(ALLOWED_VERCEL_PATHS.has(used), `disallowed Vercel path ${used}`).toBe(
        true,
      );
    }
  });
});