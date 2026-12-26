import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("ask env guard", () => {
  it("keeps GEMINI_API_KEY and env.server off client bundles", () => {
    const clientHits = execSync(
      `rg -l "GEMINI_API_KEY|@/lib/env\\.server|lib/env\\.server" src/components --glob '*.tsx' --glob '*.ts' || true`,
      { encoding: "utf8" },
    ).trim();
    expect(clientHits).toBe("");

    const useClientHits = execSync(
      `rg -l "GEMINI_API_KEY|env\\.server" src -g'*use client*' || true`,
      { encoding: "utf8" },
    ).trim();
    expect(useClientHits).toBe("");

    const publicGemini = execSync(
      `rg "NEXT_PUBLIC_GEMINI" src --glob '!node_modules' || true`,
      { encoding: "utf8" },
    ).trim();
    expect(publicGemini).toBe("");
  });
});
