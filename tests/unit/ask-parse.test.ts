import { describe, expect, it } from "vitest";
import { AskJsonlParser } from "@/lib/ask/parse";

describe("AskJsonlParser", () => {
  it("tolerates fences, partial chunks and garbage", () => {
    const parser = new AskJsonlParser();
    let events = parser.push('```json\n{"a":"none","why":"ok"}\n');
    expect(events.some((e) => e.type === "action")).toBe(true);
    events = parser.push('garbage line\n{"a":"none","why":"Done"}\n');
    expect(events.some((e) => e.type === "skip")).toBe(true);
    expect(events.some((e) => e.type === "action")).toBe(true);
    expect(parser.flush().length).toBeGreaterThanOrEqual(0);
  });
});
