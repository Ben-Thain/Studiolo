import "server-only";

import { getUser } from "@/lib/auth/session";
import { normalizeBloubPrefs, type BloubPrefs } from "@/lib/agent/prefs";

export async function loadBloubPrefsForSession(): Promise<BloubPrefs | undefined> {
  const user = await getUser();
  if (!user) return undefined;
  return normalizeBloubPrefs({
    color: user.user_metadata?.bloub_color,
    shape: user.user_metadata?.bloub_shape,
  });
}