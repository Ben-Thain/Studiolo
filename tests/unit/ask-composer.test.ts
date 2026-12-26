import { describe, expect, it } from "vitest";
import {
  applySuggestionText,
  composerRequestText,
  createEmptyComposer,
  insertMention,
  isComposerEmpty,
  serializeComposer,
  updateLastTextSegment,
} from "@/lib/ask/composer";

describe("ask composer", () => {
  it("serializes text and mentions for the API", () => {
    const segments = updateLastTextSegment(createEmptyComposer(), "Make ");
    let withMention = insertMention(segments, "id-1", "Hero heading");
    const tail = withMention.at(-1);
    if (tail?.type === "text") {
      withMention = updateLastTextSegment(withMention, `${tail.value}shorter`);
    }
    const full = withMention;
    const { request, selection } = serializeComposer(full);
    expect(request).toContain("@Hero heading");
    expect(request).toContain("shorter");
    expect(selection).toEqual(["id-1"]);
  });

  it("dedupes mentions and caps at three", () => {
    let segs = createEmptyComposer();
  for (const id of ["a", "b", "c", "d"]) {
      segs = insertMention(segs, id, id);
    }
    expect(serializeComposer(segs).selection).toHaveLength(3);
    segs = insertMention(segs, "a", "a");
    expect(serializeComposer(segs).selection).toEqual(["a", "b", "c"]);
  });

  it("clears to empty", () => {
    expect(isComposerEmpty(createEmptyComposer())).toBe(true);
    expect(
      isComposerEmpty(applySuggestionText(createEmptyComposer(), "")),
    ).toBe(true);
    expect(
      composerRequestText(
        applySuggestionText(createEmptyComposer(), "Hello"),
      ),
    ).toBe("Hello");
  });
});