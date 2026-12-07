import "server-only";

import { revalidateTag, updateTag } from "next/cache";
import { getCache } from "@vercel/functions";
import { createAdminClient } from "@/lib/supabase/admin";
import { removeProjectDomain } from "@/lib/vercel/domains";

export type DetachReason =
  "deleted" | "removed" | "changed" | "cancelled" | "expired";

function expireHostTag(hostname: string) {
  const tag = `host:${hostname.toLowerCase()}`;
  revalidateTag(tag, { expire: 0 });
  try {
    updateTag(tag);
  } catch {
    /* server action only */
  }
}

export async function detachDomain(
  siteId: string,
  reason: DetachReason,
): Promise<string[]> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("detach_site_domain", {
    p_site: siteId,
    p_reason: reason,
  });
  if (error) throw error;
  const hostnames = (data ?? []).map(
    (row: { hostname: string }) => row.hostname,
  );
  await processDetachments({ siteId });
  return hostnames;
}

export async function processDetachments(options?: {
  siteId?: string;
  hostnames?: string[];
  limit?: number;
  deadline?: number;
}): Promise<{ processed: number; done: number }> {
  const limit = options?.limit ?? 25;
  const admin = createAdminClient();
  let query = admin
    .from("domain_detachments")
    .select("id, site_id, hostname, attempts")
    .eq("status", "pending")
    .lte("next_attempt_at", new Date().toISOString())
    .order("next_attempt_at", { ascending: true })
    .limit(limit);
  if (options?.siteId) query = query.eq("site_id", options.siteId);
  if (options?.hostnames?.length) {
    query = query.in(
      "hostname",
      options.hostnames.map((host) => host.toLowerCase()),
    );
  }

  const { data: rows, error } = await query;
  if (error || !rows?.length) return { processed: 0, done: 0 };

  let done = 0;
  for (const row of rows) {
    if (options?.deadline && Date.now() >= options.deadline) break;
    const result = await removeProjectDomain(row.hostname);
    if (result.ok) {
      await admin
        .from("domain_detachments")
        .update({
          status: "done",
          done_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", row.id);
      expireHostTag(row.hostname);
      try {
        await getCache().expireTag([`host:${row.hostname.toLowerCase()}`]);
      } catch {
        /* local */
      }
      done += 1;
      continue;
    }

    const attempts = row.attempts + 1;
    const code = result.code;
    if (attempts >= 10) {
      await admin
        .from("domain_detachments")
        .update({
          status: "gave_up",
          attempts,
          last_error: code,
        })
        .eq("id", row.id);
      console.error("[domains] detach gave up", {
        hostname: row.hostname,
        siteId: row.site_id,
      });
    } else {
      const hours = Math.min(2 ** attempts, 24);
      const next = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
      await admin
        .from("domain_detachments")
        .update({
          attempts,
          last_error: code,
          next_attempt_at: next,
        })
        .eq("id", row.id);
    }
  }

  return { processed: rows.length, done };
}

export async function flushPendingDetachmentsForHosts(
  hostnames: string[],
): Promise<void> {
  if (!hostnames.length) return;
  const admin = createAdminClient();
  const { data } = await admin
    .from("domain_detachments")
    .select("hostname")
    .eq("status", "pending")
    .in(
      "hostname",
      hostnames.map((h) => h.toLowerCase()),
    );
  if (!data?.length) return;
  await processDetachments({
    hostnames: data.map((row) => row.hostname),
    limit: data.length,
  });
}

export async function hasPendingDetachment(hostname: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("domain_detachments")
    .select("id")
    .eq("status", "pending")
    .eq("hostname", hostname.toLowerCase())
    .limit(1)
    .maybeSingle();
  return Boolean(data);
}
