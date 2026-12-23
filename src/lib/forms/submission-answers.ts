import { z } from "zod";
import {
  submissionAnswerSchema,
  type SubmissionAnswer,
} from "@/lib/forms/custom-questions";

export function parseSubmissionAnswers(raw: unknown): SubmissionAnswer[] {
  const parsed = z.array(submissionAnswerSchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}
