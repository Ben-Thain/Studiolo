import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("ask live-site import guard", () => {
  it("keeps ask UI and lib out of live renderer paths", () => {
    const hits = execSync(
      `rg -l "@/lib/ask|components/sites/ask|lib/ask" src/app/s src/app/p src/lib/publish || true`,
      { encoding: "utf8" },
    ).trim();
    expect(hits).toBe("");
  });
});