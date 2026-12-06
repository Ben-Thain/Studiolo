import "server-only";

import { readServerEnv } from "@/lib/env.server";

export function domainsConnectAvailable(): boolean {
  if (process.env.DOMAINS_DRY_RUN === "1") return true;
  try {
    const env = readServerEnv();
    return Boolean(
      env.VERCEL_TOKEN && env.VERCEL_PROJECT_ID && env.VERCEL_TEAM_ID,
    );
  } catch {
    return false;
  }
}
