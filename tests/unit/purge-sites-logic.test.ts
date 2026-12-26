import { describe, expect, it } from "vitest";
import { shouldHardPurgeSite } from "@/lib/cron/purge-sites-logic";

const now = new Date("2026-06-15T12:00:00.000Z");
const msDay = 24 * 60 * 60 * 1000;

describe("shouldHardPurgeSite", () => {
  it("includes rows with purge_after past and deleted_at over 30 days ago", () => {
    expect(
      shouldHardPurgeSite(
        {
          deleted_at: new Date(now.getTime() - 31 * msDay).toISOString(),
          purge_after: new Date(now.getTime() - msDay).toISOString(),
        },
        now,
      ),
    ).toBe(true);
  });

  it("excludes restored sites", () => {
    expect(
      shouldHardPurgeSite(
        { deleted_at: null, purge_after: null },
        now,
      ),
    ).toBe(false);
  });

  it("excludes when purge_after is still in the future", () => {
    expect(
      shouldHardPurgeSite(
        {
          deleted_at: new Date(now.getTime() - 40 * msDay).toISOString(),
          purge_after: new Date(now.getTime() + msDay).toISOString(),
        },
        now,
      ),
    ).toBe(false);
  });

  it("excludes back-dated purge_after when deleted_at is under 30 days", () => {
    expect(
      shouldHardPurgeSite(
        {
          deleted_at: new Date(now.getTime() - 5 * msDay).toISOString(),
          purge_after: new Date(now.getTime() - msDay).toISOString(),
        },
        now,
      ),
    ).toBe(false);
  });
});