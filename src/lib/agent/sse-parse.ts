import type { AgentSseEvent } from "./types";

function parseSseFrame(part: string): AgentSseEvent | null {
  const line = part.split("\n").find((item) => item.startsWith("data:"));
  if (!line) return null;
  try {
    return JSON.parse(line.slice(5).trim()) as AgentSseEvent;
  } catch {
    return null;
  }
}

export function parseSse(buffer: string): { events: AgentSseEvent[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const events: AgentSseEvent[] = [];
  const parts = normalized.split("\n\n");
  const rest = parts.pop() ?? "";
  for (const part of parts) {
    const event = parseSseFrame(part);
    if (event) events.push(event);
  }
  return { events, rest };
}

/** Parse a trailing buffer when the stream closes without a final blank line. */
export function parseSseTrailing(rest: string): AgentSseEvent[] {
  const trimmed = rest.replace(/\r\n/g, "\n").trim();
  if (!trimmed) return [];
  const event = parseSseFrame(trimmed);
  return event ? [event] : [];
}