import { z } from "zod";

export function zodToGeminiParameters(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  const rest = { ...json };
  delete rest.$schema;
  return rest;
}
