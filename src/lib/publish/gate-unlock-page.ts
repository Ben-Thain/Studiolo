import "server-only";

import { cookies } from "next/headers";
import {
  gateCookieName,
  verifyGateCookieValue,
} from "@/lib/publish/gate-cookie";
import { readGateSecret } from "@/lib/publish/gate-secret";
import { createAdminClient } from "@/lib/supabase/admin";

/** Validates the visitor gate cookie against the live site row (no query/header trust). */
export async function hasValidGateCookie(slug: string): Promise<boolean> {
  const secret = readGateSecret();
  if (!secret) return false;
  const admin = createAdminClient();
  const site = await admin
    .from("sites")
    .select("id, password_enabled, gate_version")
    .eq("slug", slug)
    .is("deleted_at", null)
    .not("live_publish_id", "is", null)
    .maybeSingle();
  if (site.error || !site.data?.password_enabled) return false;
  const jar = await cookies();
  const raw = jar.get(gateCookieName(site.data.id))?.value;
  if (!raw) return false;
  return verifyGateCookieValue(
    raw,
    site.data.id,
    site.data.gate_version,
    secret,
  );
}
