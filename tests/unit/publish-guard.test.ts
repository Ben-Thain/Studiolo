import { describe, expect, it } from "vitest";
import {
  shouldSkipSameDraft,
  snapshotDraftRevision,
} from "@/lib/publish/publish-guard";

describe("publish guard", () => {
  const now = Date.parse("2026-12-05T15:00:00.000Z");

  it("reads the draft revision stored on a snapshot", () => {
    expect(snapshotDraftRevision({ draftRevision: 4 })).toBe(4);
    expect(snapshotDraftRevision({ version: 1 })).toBeNull();
    expect(snapshotDraftRevision(null)).toBeNull();
  });

  it("skips only a live publish of this same draft from the last 2 seconds", () => {
    expect(
      shouldSkipSameDraft({
        liveCreatedAt: new Date(now - 105).toISOString(),
        liveDraftRevision: 3,
        draftRevision: 3,
        now,
      }),
    ).toBe(true);
    expect(
      shouldSkipSameDraft({
        liveCreatedAt: new Date(now - 105).toISOString(),
        liveDraftRevision: 3,
        draftRevision: 4,
        now,
      }),
    ).toBe(false);
    expect(
      shouldSkipSameDraft({
        liveCreatedAt: new Date(now - 105).toISOString(),
        liveDraftRevision: null,
        draftRevision: 3,
        now,
      }),
    ).toBe(false);
    expect(
      shouldSkipSameDraft({
        liveCreatedAt: new Date(now - 2500).toISOString(),
        liveDraftRevision: 3,
        draftRevision: 3,
        now,
      }),
    ).toBe(false);
  });
});
