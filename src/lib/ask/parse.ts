import { parseAskActionLine, type AskAction } from "./schema";

export type JsonlParseEvent =
  | { type: "action"; action: AskAction; raw: string }
  | { type: "skip"; raw: string };

const FENCE_START = /^```(?:jsonl?)?\s*$/i;
const FENCE_END = /^```\s*$/;

export class AskJsonlParser {
  private buffer = "";
  private inFence = false;

  push(chunk: string): JsonlParseEvent[] {
    this.buffer += chunk;
    const out: JsonlParseEvent[] = [];
    let newline = this.buffer.indexOf("\n");
    while (newline !== -1) {
      const line = this.buffer.slice(0, newline);
      this.buffer = this.buffer.slice(newline + 1);
      const event = this.consumeLine(line);
      if (event) out.push(event);
      newline = this.buffer.indexOf("\n");
    }
    return out;
  }

  flush(): JsonlParseEvent[] {
    const tail = this.buffer.trim();
    this.buffer = "";
    if (!tail) return [];
    const event = this.consumeLine(tail);
    return event ? [event] : [];
  }

  private consumeLine(line: string): JsonlParseEvent | null {
    const trimmed = line.trim();
    if (!trimmed) return null;
    if (FENCE_START.test(trimmed)) {
      this.inFence = true;
      return null;
    }
    if (FENCE_END.test(trimmed)) {
      this.inFence = false;
      return null;
    }
    const action = parseAskActionLine(trimmed);
    if (action) return { type: "action", action, raw: trimmed };
    return { type: "skip", raw: trimmed };
  }
}

export function parseJsonlActions(text: string): AskAction[] {
  const parser = new AskJsonlParser();
  const actions: AskAction[] = [];
  for (const event of parser.push(text)) {
    if (event.type === "action") actions.push(event.action);
  }
  for (const event of parser.flush()) {
    if (event.type === "action") actions.push(event.action);
  }
  return actions;
}
