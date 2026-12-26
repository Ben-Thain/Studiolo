import { readFileSync } from "node:fs";
import path from "node:path";
import { ASK_MAX_ACTIONS } from "./constants";

const BASE = readFileSync(
  path.join(process.cwd(), "docs/refs/ai-editor/cost/system-prompt.txt"),
  "utf8",
).trim();

const SCHEMA = `
JSON Lines schema (field "a" discriminates the action). Strict JSON only; no extra keys.

setText — { "a":"setText", "id": elementId, "text": string, "why"?: string }
setImage — { "a":"setImage", "id": elementId, "asset": alias, "alt": string, "why"?: string }
swap — { "a":"swap", "id": elementId, "with": elementId, "why"?: string }
hide — { "a":"hide", "id": elementId, "why"?: string }
show — { "a":"show", "id": elementId, "why"?: string }
moveSection — { "a":"moveSection", "id": sectionId, "after"?: sectionId, "before"?: sectionId, "why"?: string }
setSize — { "a":"setSize", "id": elementId, "span"?: number, "rows"?: number, "why"?: string }
addImage — { "a":"addImage", "section": sectionId, "asset": alias, "alt": string, "why"?: string }
addText — { "a":"addText", "section": sectionId, "text": string, "why"?: string }
addSection — { "a":"addSection", "name": string, "after"?: sectionId, "why"?: string }
ask — { "a":"ask", "q": string } — only line in the reply when you need a clarification
none — { "a":"none", "why"?: string } — only line when no edit is appropriate

Assets: use att1–att4 for attached photos; img1, img2, … for assets already on the page.
At most ${ASK_MAX_ACTIONS} action lines. Locked elements and sections cannot be changed.
`.trim();

export function buildAskSystemPrompt(): string {
  return `${BASE}\n\n${SCHEMA}`;
}
