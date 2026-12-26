import { z } from "zod";
import { listProjects } from "@/lib/client-links/projects";
import type { SiteSnapshot } from "@/lib/publish/types";

const serviceSchema = z.object({
  name: z.string().trim().min(1).max(40),
  line: z.string().trim().max(80).optional(),
  price: z.number().int().min(0).max(1_000_000),
});

function collapseNote(note: string) {
  return note.trim().replace(/\s+/g, " ");
}

function buildSchema(allowPastHold: boolean) {
  return z
    .object({
      name: z.string().trim().min(1).max(60),
      note: z.string().optional(),
      projectLabel: z.string().trim().max(80).optional(),
      clientEmail: z.string().trim().max(254).optional(),
      pinnedElementId: z.string().nullable().optional(),
      showPrices: z.boolean().default(false),
      services: z.array(serviceSchema).max(5).default([]),
      holdText: z.string().trim().max(80).optional(),
      holdUntil: z.string().optional(),
    })
    .superRefine((data, ctx) => {
      if (data.note !== undefined && data.note.length > 0) {
        const collapsed = collapseNote(data.note);
        if (collapsed.length > 140) {
          ctx.addIssue({
            code: "custom",
            message: "note_too_long",
            path: ["note"],
          });
        }
      }
      const rows = data.services.filter((s) => s.name.trim().length > 0);
      if (data.showPrices && rows.length === 0) {
        ctx.addIssue({
          code: "custom",
          message: "services_required",
          path: ["showPrices"],
        });
      }
      const hasHoldText = (data.holdText?.trim().length ?? 0) > 0;
      const hasHoldUntil = (data.holdUntil?.trim().length ?? 0) > 0;
      if (hasHoldText !== hasHoldUntil) {
        ctx.addIssue({
          code: "custom",
          message: "hold_pair",
          path: ["holdUntil"],
        });
      }
      if (!allowPastHold && hasHoldUntil && data.holdUntil) {
        const today = new Date().toISOString().slice(0, 10);
        if (data.holdUntil < today) {
          ctx.addIssue({
            code: "custom",
            message: "hold_past",
            path: ["holdUntil"],
          });
        }
      }
    });
}

export type ClientLinkInput = z.infer<ReturnType<typeof buildSchema>>;

function normalise(data: ClientLinkInput) {
  const note =
    data.note && collapseNote(data.note).length > 0
      ? collapseNote(data.note)
      : null;
  const services = data.services
    .map((row) => ({
      name: row.name.trim(),
      line: row.line?.trim() || undefined,
      price: row.price,
    }))
    .filter((row) => row.name.length > 0);
  const holdText = data.holdText?.trim() || null;
  const holdUntil = data.holdUntil?.trim() || null;
  const projectLabel = data.projectLabel?.trim() || null;
  const clientEmail = data.clientEmail?.trim() || null;
  return {
    ...data,
    note,
    projectLabel:
      projectLabel && projectLabel.length >= 1 && projectLabel.length <= 80
        ? projectLabel
        : null,
    clientEmail:
      clientEmail && clientEmail.length >= 3 && clientEmail.length <= 254
        ? clientEmail
        : null,
    services,
    holdText: holdText && holdUntil ? holdText : null,
    holdUntil: holdText && holdUntil ? holdUntil : null,
    showPrices: data.showPrices && services.length > 0,
    stage: "pitch" as const,
  };
}

export function validateClientLinkInput(
  raw: unknown,
  snapshot: SiteSnapshot,
  options?: { allowPastHold?: boolean },
) {
  const parsed = buildSchema(options?.allowPastHold ?? false).safeParse(raw);
  if (!parsed.success) return parsed;
  const data = parsed.data;
  const projects = listProjects(snapshot);
  const projectIds = new Set(projects.map((p) => p.id));
  if (data.pinnedElementId && !projectIds.has(data.pinnedElementId)) {
    return {
      success: false as const,
      error: new z.ZodError([
        { code: "custom", message: "bad_pin", path: ["pinnedElementId"] },
      ]),
    };
  }
  return { success: true as const, data: normalise(data) };
}

export function validateClientLinkUpdate(
  raw: unknown,
  snapshot: SiteSnapshot,
  existingHoldUntil: string | null,
) {
  const allowPastHold =
    existingHoldUntil !== null &&
    typeof raw === "object" &&
    raw !== null &&
    "holdUntil" in raw &&
    (raw as { holdUntil?: string }).holdUntil === existingHoldUntil;
  return validateClientLinkInput(raw, snapshot, { allowPastHold });
}
