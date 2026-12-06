import "server-only";

import { revalidatePath } from "next/cache";
import { invalidateSiteCaches } from "@/lib/sites/hooks";

export async function runDomainPostWrite(
  siteId: string,
  step: string,
): Promise<void> {
  try {
    await invalidateSiteCaches(siteId);
    revalidatePath(`/sites/${siteId}/settings`);
    revalidatePath(`/sites/${siteId}/settings/domain`);
  } catch {
    console.error("[domains] post-write side effect failed", { siteId, step });
  }
}
