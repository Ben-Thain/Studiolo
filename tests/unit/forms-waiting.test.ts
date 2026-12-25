import { describe, expect, it } from "vitest";
import {
  repliedLabel,
  viaLinkLabel,
  waitingDays,
  waitingLabel,
} from "@/lib/forms/waiting";

describe("waitingDays", () => {
  const created = "2026-01-01T12:00:00.000Z";

  it("returns null before 72 hours", () => {
    const now = new Date("2026-01-03T11:00:00.000Z");
    expect(waitingDays(created, now)).toBeNull();
  });

  it("returns at least 3 from 72 hours", () => {
    const now = new Date("2026-01-04T12:00:00.000Z");
    expect(waitingDays(created, now)).toBe(3);
  });

  it("caps the label at 30+ days", () => {
    expect(waitingLabel(30)).toBe("Waiting 30+ days");
    expect(waitingLabel(12)).toBe("Waiting 12 days");
  });
});

describe("repliedLabel", () => {
  it("says today for the same UTC day", () => {
    const now = new Date("2026-03-10T18:00:00.000Z");
    expect(repliedLabel("2026-03-10T08:00:00.000Z", now)).toBe("Replied today");
  });
});

describe("viaLinkLabel", () => {
  it("wraps the client name", () => {
    expect(viaLinkLabel(" Hannah ")).toBe("via Hannah\u2019s link");
  });
});
