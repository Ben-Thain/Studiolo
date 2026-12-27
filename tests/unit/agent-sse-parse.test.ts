import { describe, expect, it } from "vitest";
import { parseSse, parseSseTrailing } from "@/lib/agent/sse-parse";

describe("agent SSE parser", () => {
  it("parses events split across chunks and CRLF", () => {
    const chunk1 =
      'data: {"t":"text","text":"Hi"}\r\n\r\ndata: {"t":"do';
    const chunk2 = 'ne","mutated":false}\n\n';
    const first = parseSse(chunk1);
    expect(first.events).toHaveLength(1);
    expect(first.events[0]).toEqual({ t: "text", text: "Hi" });
    const second = parseSse(first.rest + chunk2);
    expect(second.events).toHaveLength(1);
    expect(second.events[0]).toEqual({ t: "done", mutated: false });
  });

  it("flushes a trailing frame without a terminating blank line", () => {
    const { events, rest } = parseSse('data: {"t":"text","text":"hey"}');
    expect(events).toHaveLength(0);
    const trailing = parseSseTrailing(rest);
    expect(trailing).toEqual([{ t: "text", text: "hey" }]);
  });
});