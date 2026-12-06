import { getPublicEnv } from "@/lib/env";

export const dynamic = "force-dynamic";
import { isAppHost } from "@/lib/auth/routes";
import { resolveHost } from "@/lib/publish/host-map";
import { robotsTxt } from "@/lib/publish/public-robots";
import { privateNoStoreHeaders } from "@/lib/publish/private-response";
import { resolveHostLookupKey } from "@/lib/publish/tenant-host";

export async function GET(request: Request) {
  const env = getPublicEnv();
  const host = request.headers.get("host");
  const onApp = isAppHost(host, {
    appUrl: env.NEXT_PUBLIC_APP_URL,
    rootDomain: env.NEXT_PUBLIC_ROOT_DOMAIN,
  });
  const lookup = resolveHostLookupKey(host, env);
  const resolved = !onApp && lookup ? await resolveHost(lookup) : null;
  const origin = host
    ? `https://${host.split(":")[0]}`
    : env.NEXT_PUBLIC_APP_URL;
  const body = robotsTxt({
    tenant: !onApp,
    resolved,
    sitemapUrl:
      resolved && !resolved.passwordEnabled ? `${origin}/sitemap.xml` : null,
  });
  const cache =
    resolved?.passwordEnabled === true
      ? privateNoStoreHeaders({ varyCookie: true })
      : {};
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", ...cache },
  });
}
