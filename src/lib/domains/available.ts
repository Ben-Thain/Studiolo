import "server-only";

import { readServerEnv } from "@/lib/env.server";

export function domainsConnectAvailable(): boolean {
  try {
    const env = readServerEnv();
    if (env.DOMAINS_DRY_RUN === "1") return true;
    return Boolean(
      env.VERCEL_TOKEN && env.VERCEL_PROJECT_ID && env.VERCEL_TEAM_ID,
    );
  } catch {
    return false;
  }
}
