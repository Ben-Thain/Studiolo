import { describe, expect, it } from "vitest";
import { customQuestionsSchema } from "@/lib/forms/custom-questions";

describe("customQuestionsSchema", () => {
  it("allows up to two questions", () => {
    const result = customQuestionsSchema.safeParse([
      {
        id: "q_aaaaaa",
        label: "Budget",
        kind: "short",
        required: false,
      },
      {
        id: "q_bbbbbb",
        label: "Timeline",
        kind: "long",
        required: true,
      },
    ]);
    expect(result.success).toBe(true);
  });

  it("rejects more than two questions", () => {
    const result = customQuestionsSchema.safeParse([
      { id: "q_aaaaaa", label: "a", kind: "short", required: false },
      { id: "q_bbbbbb", label: "b", kind: "short", required: false },
      { id: "q_cccccc", label: "c", kind: "short", required: false },
    ]);
    expect(result.success).toBe(false);
  });

  it("rejects duplicate ids", () => {
    const result = customQuestionsSchema.safeParse([
      { id: "q_aaaaaa", label: "a", kind: "short", required: false },
      { id: "q_aaaaaa", label: "b", kind: "short", required: false },
    ]);
    expect(result.success).toBe(false);
  });
});
