import type { Metadata } from "next";
import { headers } from "next/headers";
import { isAppHost } from "@/lib/auth/routes";
import { LiveMissing, NoSiteMissing } from "@/components/sites/live-missing";
import { getPublicEnv } from "@/lib/env";
import { getLiveSiteBySlug } from "@/lib/publish/live-site";
import { SLUG_HEADER, TENANT_HEADER } from "@/lib/publish/tenant-host";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

function onTenantHost(host: string | null): boolean {
  if (!host) return false;
  const name = host.split(",")[0]?.split(":")[0]?.trim();
  if (!name) return false;
  const env = getPublicEnv();
  return !isAppHost(name, {
    appUrl: env.NEXT_PUBLIC_APP_URL,
    rootDomain: env.NEXT_PUBLIC_ROOT_DOMAIN,
  });
}

export default async function PublicNotFound() {
  const requestHeaders = await headers();
  const slug = requestHeaders.get(SLUG_HEADER);
  const live = slug ? await getLiveSiteBySlug(slug) : null;
  if (!live) return <NoSiteMissing />;
  const tenant =
    requestHeaders.get(TENANT_HEADER) === "1" ||
    onTenantHost(requestHeaders.get("x-forwarded-host"));
  const basePath = tenant ? "" : `/s/${live.slug}`;
  return <LiveMissing snapshot={live.snapshot} basePath={basePath} />;
}
