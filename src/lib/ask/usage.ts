import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import { ASK_DAILY_LIMIT } from "./constants";

export async function askUsageToday(userId: string): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("ask_usage_today", {
    p_user: userId,
  });
  if (error) throw error;
  return typeof data === "number" ? data : 0;
}

export async function askUsageTake(
  userId: string,
  limit = ASK_DAILY_LIMIT,
): Promise<{ ok: boolean; used: number }> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("ask_usage_take", {
    p_user: userId,
    p_limit: limit,
  });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return {
    ok: Boolean(row?.ok),
    used: typeof row?.n_used === "number" ? row.n_used : limit,
  };
}

export async function askUsageRefund(userId: string): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.rpc("ask_usage_refund", { p_user: userId });
  if (error) throw error;
}
