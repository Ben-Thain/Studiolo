import { createHash, timingSafeEqual } from "node:crypto";
import { getServerEnv } from "@/lib/env.server";

/** Vercel cron: `Authorization: Bearer ${CRON_SECRET}` (timing-safe). */
export function cronAuthorised(request: Request): boolean {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return false;
  const token = header.slice("Bearer ".length);
  if (!token.length) return false;
  let secret: string;
  try {
    secret = getServerEnv().CRON_SECRET;
  } catch {
    return false;
  }
  if (!secret.length) return false;
  const digestA = createHash("sha256").update(token).digest();
  const digestB = createHash("sha256").update(secret).digest();
  return timingSafeEqual(digestA, digestB);
}