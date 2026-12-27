import { z } from "zod";

/** Fields accepted on Gemini `functionDeclarations[].parameters` (OpenAPI subset). */
const GEMINI_PARAMETER_KEYS = new Set([
  "type",
  "nullable",
  "required",
  "format",
  "description",
  "properties",
  "items",
  "enum",
  "propertyOrdering",
  "maxItems",
  "minItems",
]);

function sanitizeGeminiSchemaNode(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeGeminiSchemaNode(item));
  }
  if (!value || typeof value !== "object") return value;

  const input = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  for (const key of Object.keys(input)) {
    if (!GEMINI_PARAMETER_KEYS.has(key)) continue;
    const raw = input[key];
    if (key === "properties" && raw && typeof raw === "object" && !Array.isArray(raw)) {
      const props: Record<string, unknown> = {};
      for (const [propKey, propValue] of Object.entries(
        raw as Record<string, unknown>,
      )) {
        props[propKey] = sanitizeGeminiSchemaNode(propValue);
      }
      if (Object.keys(props).length > 0) out.properties = props;
      continue;
    }
    if (key === "items") {
      out.items = sanitizeGeminiSchemaNode(raw);
      continue;
    }
    out[key] = raw;
  }

  return out;
}

export function sanitizeGeminiParameters(
  schema: Record<string, unknown>,
): Record<string, unknown> {
  const sanitized = sanitizeGeminiSchemaNode(schema) as Record<string, unknown>;
  if (sanitized.type === "object" && !("properties" in sanitized)) {
    return { type: "object" };
  }
  return sanitized;
}

export function zodToGeminiParameters(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  const rest = { ...json };
  delete rest.$schema;
  return sanitizeGeminiParameters(rest);
}

/** Test helper: fail if any unsupported JSON Schema keys remain anywhere in the tree. */
export function collectForbiddenGeminiSchemaKeys(
  value: unknown,
  path = "",
): string[] {
  const forbidden = new Set([
    "$schema",
    "additionalProperties",
    "$defs",
    "$ref",
    "default",
    "oneOf",
    "anyOf",
    "allOf",
    "pattern",
    "title",
    "const",
  ]);
  const hits: string[] = [];
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      hits.push(...collectForbiddenGeminiSchemaKeys(item, `${path}[${index}]`));
    });
    return hits;
  }
  if (!value || typeof value !== "object") return hits;
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const childPath = path ? `${path}.${key}` : key;
    if (forbidden.has(key)) hits.push(childPath);
    hits.push(...collectForbiddenGeminiSchemaKeys(child, childPath));
  }
  return hits;
}