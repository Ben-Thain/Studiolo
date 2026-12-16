import { headers } from "next/headers";
import { visitorHash, isCountableRequest } from "@/lib/client-links/visitor";
import { getServerEnv } from "@/lib/env.server";
import { GATE_UNLOCKED_HEADER } from "@/lib/publish/tenant-host";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

function clientIp(header: Headers): string {
  const forwarded = header.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? "";
  return header.get("x-real-ip")?.trim() ?? "";
}

export async function maybeRecordClientLinkOpen(input: {
  linkId: string;
  siteId: string;
  ownerId: string;
  passwordEnabled: boolean;
  unlocked: boolean;
}) {
  const requestHeaders = await headers();
  if (!isCountableRequest(requestHeaders)) return;
  if (input.passwordEnabled && !input.unlocked) return;
  if (
    requestHeaders.get(GATE_UNLOCKED_HEADER) !== "1" &&
    input.passwordEnabled
  ) {
    return;
  }
  try {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (auth.user?.id === input.ownerId) return;
  } catch {
    /* no session */
  }
  const salt = getServerEnv().IP_HASH_SALT;
  const day = new Date().toISOString().slice(0, 10);
  const hash = visitorHash({
    salt,
    day,
    linkId: input.linkId,
    ip: clientIp(requestHeaders),
    ua: requestHeaders.get("user-agent") ?? "",
  });
  try {
    const admin = createAdminClient();
    await admin.rpc("record_client_link_open", {
      link: input.linkId,
      visitor: hash,
    });
  } catch {
    /* best effort */
  }
}
