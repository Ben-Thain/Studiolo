import { afterEach, describe, expect, it, vi } from "vitest";
import { runAgentTurn } from "@/lib/agent/run";
import type { AgentSseEvent } from "@/lib/agent/types";

describe("runAgentTurn conversational replies", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns visible assistant text for a plain "hey" message', async () => {
    vi.stubEnv("E2E_STACK", "1");
    const events: AgentSseEvent[] = [];
    await runAgentTurn({
      ctx: { userId: "user-1", route: "/sites" },
      messages: [],
      request: "hey",
      emit: (chunk) => {
        const line = chunk.split("\n").find((part) => part.startsWith("data:"));
        if (line) events.push(JSON.parse(line.slice(5).trim()) as AgentSseEvent);
      },
    });

    const textEvent = events.find((event) => event.t === "text");
    expect(textEvent).toBeDefined();
    expect(textEvent?.t === "text" && textEvent.text.trim().length).toBeGreaterThan(
      0,
    );
    expect(events.some((event) => event.t === "done")).toBe(true);
  });

  it('returns visible assistant text for a plain "hi" message', async () => {
    vi.stubEnv("E2E_STACK", "1");
    const events: AgentSseEvent[] = [];
    await runAgentTurn({
      ctx: { userId: "user-1", route: "/sites" },
      messages: [],
      request: "hi",
      emit: (chunk) => {
        const line = chunk.split("\n").find((part) => part.startsWith("data:"));
        if (line) events.push(JSON.parse(line.slice(5).trim()) as AgentSseEvent);
      },
    });

    const textEvent = events.find((event) => event.t === "text");
    expect(textEvent?.t).toBe("text");
    if (textEvent?.t === "text") {
      expect(textEvent.text.toLowerCase()).not.toContain("couldn't");
    }
  });
});