import { ASK_MAX_REQUEST_CHARS } from "./constants";

export type ComposerMention = {
  type: "mention";
  elementId: string;
  label: string;
};

export type ComposerText = {
  type: "text";
  value: string;
};

export type ComposerSegment = ComposerText | ComposerMention;

export const ASK_MAX_MENTIONS = 3;

export function createEmptyComposer(): ComposerSegment[] {
  return [{ type: "text", value: "" }];
}

export function isComposerEmpty(segments: ComposerSegment[]): boolean {
  return (
    segments.length === 0 ||
    (segments.length === 1 &&
      segments[0]?.type === "text" &&
      !segments[0].value.trim())
  );
}

export function composerRequestText(segments: ComposerSegment[]): string {
  return segments
    .map((part) =>
      part.type === "mention" ? `@${part.label}` : part.value,
    )
    .join("")
    .replace(/\s+/g, " ")
    .trim();
}

export function composerMentionIds(segments: ComposerSegment[]): string[] {
  const ids: string[] = [];
  for (const part of segments) {
    if (part.type !== "mention") continue;
    if (!ids.includes(part.elementId)) ids.push(part.elementId);
    if (ids.length >= ASK_MAX_MENTIONS) break;
  }
  return ids;
}

export function serializeComposer(segments: ComposerSegment[]): {
  request: string;
  selection: string[];
} {
  return {
    request: composerRequestText(segments),
    selection: composerMentionIds(segments),
  };
}

export function composerCharCount(segments: ComposerSegment[]): number {
  return composerRequestText(segments).length;
}

export function composerWithinLimit(segments: ComposerSegment[]): boolean {
  return composerCharCount(segments) <= ASK_MAX_REQUEST_CHARS;
}

/** Insert a mention deduped, splitting the last text segment. */
export function insertMention(
  segments: ComposerSegment[],
  elementId: string,
  label: string,
): ComposerSegment[] {
  const ids = composerMentionIds(segments);
  if (ids.includes(elementId)) return segments;
  if (ids.length >= ASK_MAX_MENTIONS) return segments;

  const next = [...segments];
  const last = next[next.length - 1];
  if (last?.type === "text") {
    const trimmed = last.value.replace(/\s+$/, "");
    next[next.length - 1] = { type: "text", value: trimmed };
    next.push({ type: "mention", elementId, label });
    next.push({ type: "text", value: " " });
    return next;
  }
  next.push({ type: "mention", elementId, label });
  next.push({ type: "text", value: " " });
  return next;
}

export function applySuggestionText(
  segments: ComposerSegment[],
  suggestion: string,
): ComposerSegment[] {
  return [{ type: "text", value: suggestion }];
}

export function removeMentionAtIndex(
  segments: ComposerSegment[],
  mentionIndex: number,
): ComposerSegment[] {
  const next: ComposerSegment[] = [];
  segments.forEach((part, index) => {
    if (part.type === "mention" && index === mentionIndex) return;
    next.push(part);
  });
  return mergeAdjacentText(next);
}

function mergeAdjacentText(segments: ComposerSegment[]): ComposerSegment[] {
  const out: ComposerSegment[] = [];
  for (const part of segments) {
    const prev = out[out.length - 1];
    if (part.type === "text" && prev?.type === "text") {
      prev.value += part.value;
    } else {
      out.push({ ...part });
    }
  }
  if (out.length === 0) return createEmptyComposer();
  return out;
}

export function updateLastTextSegment(
  segments: ComposerSegment[],
  value: string,
): ComposerSegment[] {
  if (segments.length === 0) return [{ type: "text", value }];
  const next = segments.map((part) => ({ ...part })) as ComposerSegment[];
  const last = next[next.length - 1];
  if (last?.type === "text") {
    last.value = value;
    return next;
  }
  next.push({ type: "text", value });
  return next;
}

export function segmentsFromPlainText(text: string): ComposerSegment[] {
  if (!text) return createEmptyComposer();
  return [{ type: "text", value: text }];
}