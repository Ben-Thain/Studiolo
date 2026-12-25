import { describe, expect, it } from "vitest";
import { parseAnswersFromPost } from "@/lib/forms/parse-answers";
import type { CustomQuestion } from "@/lib/forms/custom-questions";

describe("parseAnswersFromPost", () => {
  const questions: CustomQuestion[] = [
    {
      id: "q_req",
      label: "Date?",
      kind: "short",
      required: true,
    },
    {
      id: "q_opt",
      label: "Notes",
      kind: "long",
      required: false,
    },
  ];

  it("accepts when a required question id was omitted (stale cached page)", () => {
    const result = parseAnswersFromPost(questions, {
      q_opt: "hello",
    });
    expect(result).toEqual({
      ok: true,
      answers: [{ id: "q_opt", label: "Notes", value: "hello" }],
    });
  });

  it("rejects empty value when a required id is posted", () => {
    const result = parseAnswersFromPost(questions, { q_req: "  " });
    expect(result).toEqual({
      ok: false,
      fieldId: "q_req",
      message: "Add an answer.",
    });
  });
});
