import { describe, expect, it } from "vitest";
import { skipAskDailyLimitForTesting } from "@/lib/ask/testing-override";

describe("testingOverride bypass", () => {
  it("skips the daily cap only when testingOverride is true", () => {
    expect(skipAskDailyLimitForTesting(undefined)).toBe(false);
    expect(skipAskDailyLimitForTesting(false)).toBe(false);
    expect(skipAskDailyLimitForTesting(true)).toBe(true);
  });
});