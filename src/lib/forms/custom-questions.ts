import { z } from "zod";

export const customQuestionKindSchema = z.enum(["short", "long"]);

export const customQuestionSchema = z.object({
  id: z
    .string()
    .regex(/^q_[a-z0-9]{6}$/),
  label: z.string().trim().min(1).max(60),
  kind: customQuestionKindSchema,
  required: z.boolean(),
});

export const customQuestionsSchema = z
  .array(customQuestionSchema)
  .max(2)
  .superRefine((rows, ctx) => {
    const ids = new Set<string>();
    for (const row of rows) {
      if (ids.has(row.id)) {
        ctx.addIssue({ code: "custom", message: "duplicate question id" });
      }
      ids.add(row.id);
    }
  });

export type CustomQuestion = z.infer<typeof customQuestionSchema>;

export const submissionAnswerSchema = z.object({
  id: z.string(),
  label: z.string(),
  value: z.string().max(1000),
});

export type SubmissionAnswer = z.infer<typeof submissionAnswerSchema>;

export function newQuestionId(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  let suffix = "";
  for (const byte of bytes) suffix += alphabet[byte % alphabet.length]!;
  return `q_${suffix}`;
}