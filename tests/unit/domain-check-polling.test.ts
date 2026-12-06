import { describe, expect, it } from "vitest";
import {
  DOMAIN_CHECK_POLL_WINDOW_MS,
  domainCheckPollCount,
  domainCheckPollDelaysMs,
} from "@/lib/domains/check-polling";

describe("domain check polling schedule", () => {
  it("uses 10s, 20s, 30s then 60s delays within a 10 minute window", () => {
    const delays = domainCheckPollDelaysMs();
    expect(delays.slice(0, 3)).toEqual([10_000, 20_000, 30_000]);
    expect(delays.slice(3)).toEqual(Array(9).fill(60_000));
    expect(delays.reduce((sum, value) => sum + value, 0)).toBe(
      DOMAIN_CHECK_POLL_WINDOW_MS,
    );
    expect(domainCheckPollCount()).toBe(12);
  });
});
