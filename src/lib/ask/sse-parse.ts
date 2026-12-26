/** Parse one or more complete SSE `data:` JSON payloads from a buffer. */
export function parseSseChunk(buffer: string): {
  messages: Record<string, unknown>[];
  rest: string;
} {
  const parts = buffer.split("\n\n");
  const rest = parts.pop() ?? "";
  const messages: Record<string, unknown>[] = [];
  for (const part of parts) {
    for (const line of part.split("\n")) {
      if (!line.startsWith("data:")) continue;
      try {
        messages.push(
          JSON.parse(line.slice(5).trim()) as Record<string, unknown>,
        );
      } catch {
        // skip malformed line
      }
    }
  }
  return { messages, rest };
}