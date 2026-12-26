"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/session";
import { getSite } from "@/lib/sites/data";

async function requireOwner(siteId: string) {
  await requireUser();
  await getSite(siteId);
}

export async function countUnreadSubmissions(siteId: string): Promise<number> {
  await requireOwner(siteId);
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("submissions")
    .select("id", { count: "exact", head: true })
    .eq("site_id", siteId)
    .is("read_at", null);
  if (error) return 0;
  return count ?? 0;
}

export async function markSubmissionRead(siteId: string, submissionId: string) {
  await requireOwner(siteId);
  const supabase = await createClient();
  const { error } = await supabase
    .from("submissions")
    .update({ read_at: new Date().toISOString() })
    .eq("site_id", siteId)
    .eq("id", submissionId)
    .is("read_at", null);
  if (error) return { ok: false as const };
  revalidatePath(`/sites/${siteId}/submissions`);
  revalidatePath(`/sites/${siteId}/submissions/${submissionId}`);
  return { ok: true as const };
}

export async function setSubmissionReplied(
  siteId: string,
  submissionId: string,
  replied: boolean,
) {
  await requireOwner(siteId);
  const supabase = await createClient();
  const { error } = await supabase
    .from("submissions")
    .update({ replied_at: replied ? new Date().toISOString() : null })
    .eq("site_id", siteId)
    .eq("id", submissionId);
  if (error) return { ok: false as const };
  revalidatePath(`/sites/${siteId}/submissions`);
  revalidatePath(`/sites/${siteId}/submissions/${submissionId}`);
  return { ok: true as const };
}

export async function deleteSubmission(siteId: string, submissionId: string) {
  await requireOwner(siteId);
  const supabase = await createClient();
  const { error } = await supabase
    .from("submissions")
    .delete()
    .eq("site_id", siteId)
    .eq("id", submissionId);
  if (error) return { ok: false as const };
  revalidatePath(`/sites/${siteId}/submissions`);
  return { ok: true as const };
}

export async function touchRepliedOnMailto(
  siteId: string,
  submissionId: string,
) {
  await requireOwner(siteId);
  const supabase = await createClient();
  const { data } = await supabase
    .from("submissions")
    .select("replied_at")
    .eq("site_id", siteId)
    .eq("id", submissionId)
    .maybeSingle();
  if (data?.replied_at) return { ok: true as const };
  return setSubmissionReplied(siteId, submissionId, true);
}

export async function listSubmissionRows(siteId: string, offset: number) {
  await requireOwner(siteId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("submissions")
    .select(
      "id, name, email, message, created_at, read_at, replied_at, client_link_id, client_link_label, answers",
    )
    .eq("site_id", siteId)
    .order("created_at", { ascending: false })
    .range(offset, offset + 49);
  if (error) throw new Error("Could not load submissions.");
  return data;
}

export type ClientLinkDisplay = { name: string; active: boolean };

export async function loadClientLinkDisplay(
  siteId: string,
  linkIds: string[],
): Promise<Record<string, ClientLinkDisplay>> {
  if (!linkIds.length) return {};
  try {
    await requireOwner(siteId);
  } catch {
    return {};
  }
  const admin = createAdminClient();
  const { data } = await admin
    .from("client_links")
    .select("id, name, active")
    .eq("site_id", siteId)
    .in("id", linkIds);
  const map: Record<string, ClientLinkDisplay> = {};
  for (const row of data ?? []) {
    map[row.id] = { name: row.name, active: row.active };
  }
  return map;
}

/** @deprecated use loadClientLinkDisplay */
export async function loadClientLinkNames(
  siteId: string,
  linkIds: string[],
): Promise<Record<string, string>> {
  const rows = await loadClientLinkDisplay(siteId, linkIds);
  return Object.fromEntries(
    Object.entries(rows).map(([id, row]) => [id, row.name]),
  );
}
