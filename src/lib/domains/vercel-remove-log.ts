import type { VercelDomainErrorCode } from "@/lib/vercel/domain-codes";
import { removeProjectDomain } from "@/lib/vercel/domains";

export async function removeProjectDomainOrLog(
  siteId: string,
  hostname: string,
): Promise<void> {
  const result = await removeProjectDomain(hostname);
  if (!result.ok) {
    console.error("[domains] vercel remove failed", {
      siteId,
      hostname,
      code: result.code satisfies VercelDomainErrorCode,
    });
  }
}