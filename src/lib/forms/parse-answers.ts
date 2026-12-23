import type { CustomQuestion } from "@/lib/forms/custom-questions";
import type { SubmissionAnswer } from "@/lib/forms/custom-questions";

export type ParsedAnswersResult =
  | { ok: true; answers: SubmissionAnswer[] }
  | { ok: false; fieldId?: string; message: string };

function normalizeValue(raw: string): string {
  return raw.replace(/\r\n/g, "\n").trim();
}

export function parseAnswersFromPost(
  questions: CustomQuestion[],
  posted: Record<string, string | undefined>,
): ParsedAnswersResult {
  const byId = new Map(questions.map((q) => [q.id, q]));
  const answers: SubmissionAnswer[] = [];

  for (const [id, raw] of Object.entries(posted)) {
    const question = byId.get(id);
    if (!question) continue;
    const value = normalizeValue(raw ?? "");
    if (!value) {
      if (question.required) {
        return { ok: false, fieldId: id, message: "Add an answer." };
      }
      continue;
    }
    if (value.length > 1000) {
      return { ok: false, fieldId: id, message: "Answer is too long." };
    }
    answers.push({ id, label: question.label, value });
  }

  for (const question of questions) {
    if (!question.required) continue;
    if (!answers.some((a) => a.id === question.id)) {
      return { ok: false, fieldId: question.id, message: "Add an answer." };
    }
  }

  return { ok: true, answers };
}

export function collectPostedAnswers(
  body: Record<string, unknown>,
  prefix = "answers",
): Record<string, string> {
  const out: Record<string, string> = {};
  const nested = body[prefix] ?? body.answers;
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    for (const [key, val] of Object.entries(
      nested as Record<string, unknown>,
    )) {
      if (typeof val === "string") out[key] = val;
    }
  }
  for (const [key, val] of Object.entries(body)) {
    if (key.startsWith(`${prefix}[`) && key.endsWith("]")) {
      const id = key.slice(prefix.length + 1, -1);
      if (typeof val === "string") out[id] = val;
    }
  }
  return out;
}
