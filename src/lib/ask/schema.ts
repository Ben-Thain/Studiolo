import { z } from "zod";
import { GRID_COLUMNS } from "@/editor/grid";
import { ASK_MAX_REQUEST_CHARS } from "./constants";

export const ASK_WHY_MAX = 80;
export const ASK_ALT_MAX = 250;
export const ASK_TEXT_MAX = 4_000;
export const ASK_SECTION_NAME_MAX = 60;
export const ASK_ELEMENT_ID_MAX = 64;

const idField = z.string().min(1).max(ASK_ELEMENT_ID_MAX);
const whyField = z.string().min(1).max(ASK_WHY_MAX).optional();
const sectionField = z.string().min(1).max(ASK_ELEMENT_ID_MAX);
const assetField = z
  .string()
  .min(1)
  .max(32)
  .regex(/^(att[1-4]|[a-zA-Z0-9_-]+)$/);
const textField = z.string().min(1).max(ASK_TEXT_MAX);
const altField = z.string().min(1).max(ASK_ALT_MAX);
const spanField = z.number().int().min(1).max(GRID_COLUMNS).optional();
const rowsField = z.number().int().min(1).max(400).optional();
const questionField = z.string().min(1).max(ASK_MAX_REQUEST_CHARS);

export const askActionSchema = z.discriminatedUnion("a", [
  z
    .object({
      a: z.literal("setText"),
      id: idField,
      text: textField,
      why: whyField,
    })
    .strict(),
  z
    .object({
      a: z.literal("setImage"),
      id: idField,
      asset: assetField,
      alt: altField,
      why: whyField,
    })
    .strict(),
  z
    .object({
      a: z.literal("swap"),
      id: idField,
      with: idField,
      why: whyField,
    })
    .strict(),
  z
    .object({
      a: z.literal("hide"),
      id: idField,
      why: whyField,
    })
    .strict(),
  z
    .object({
      a: z.literal("show"),
      id: idField,
      why: whyField,
    })
    .strict(),
  z
    .object({
      a: z.literal("moveSection"),
      id: idField,
      after: idField.optional(),
      before: idField.optional(),
      why: whyField,
    })
    .strict(),
  z
    .object({
      a: z.literal("setSize"),
      id: idField,
      span: spanField,
      rows: rowsField,
      why: whyField,
    })
    .strict()
    .refine((v) => v.span !== undefined || v.rows !== undefined, {
      message: "setSize needs span and/or rows",
    }),
  z
    .object({
      a: z.literal("addImage"),
      section: sectionField,
      asset: assetField,
      alt: altField,
      why: whyField,
    })
    .strict(),
  z
    .object({
      a: z.literal("addText"),
      section: sectionField,
      text: textField,
      why: whyField,
    })
    .strict(),
  z
    .object({
      a: z.literal("addSection"),
      name: z.string().min(1).max(ASK_SECTION_NAME_MAX),
      after: idField.optional(),
      why: whyField,
    })
    .strict(),
  z
    .object({
      a: z.literal("ask"),
      q: questionField,
      options: z.array(z.string().min(1).max(40)).min(1).max(3).optional(),
    })
    .strict(),
  z
    .object({
      a: z.literal("none"),
      why: whyField,
    })
    .strict(),
]);

export type AskAction = z.infer<typeof askActionSchema>;

export function parseAskActionLine(line: string): AskAction | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  try {
    const json = JSON.parse(trimmed) as unknown;
    const parsed = askActionSchema.safeParse(json);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
