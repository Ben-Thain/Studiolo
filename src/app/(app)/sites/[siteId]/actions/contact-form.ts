"use server";

import { revalidatePath } from "next/cache";
import {
  customQuestionsSchema,
  type CustomQuestion,
} from "@/lib/forms/custom-questions";
import { FORM_COPY } from "@/lib/sites/copy";
import { getSite } from "@/lib/sites/data";
import { invalidateSiteCaches } from "@/lib/sites/hooks";
import { createClient } from "@/lib/supabase/server";

export type SaveContactFormResult =
  | { ok: true }
  | { ok: false; error: string; field?: string };

export async function saveContactFormSettings(
  siteId: string,
  questions: CustomQuestion[],
): Promise<SaveContactFormResult> {
  await getSite(siteId);
  const parsed = customQuestionsSchema.safeParse(questions);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    if (first?.path[0] === "label") {
      return { ok: false, error: FORM_COPY.labelRequired, field: "label" };
    }
    return { ok: false, error: FORM_COPY.saveFailed };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("sites")
    .update({ custom_questions: parsed.data })
    .eq("id", siteId);
  if (error) return { ok: false, error: FORM_COPY.saveFailed };
  await invalidateSiteCaches(siteId);
  revalidatePath(`/sites/${siteId}/settings`);
  revalidatePath(`/sites/${siteId}/settings/contact-form`);
  return { ok: true };
}