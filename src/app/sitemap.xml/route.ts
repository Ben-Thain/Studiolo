import { getPublicEnv } from "@/lib/env";

export const dynamic = "force-dynamic";
import { isAppHost } from "@/lib/auth/routes";
import { getLiveSiteBySlug } from "@/lib/publish/live-site";
import { resolveHost } from "@/lib/publish/host-map";
import { sitemapXml } from "@/lib/publish/public-robots";
import { privateNoStoreHeaders } from "@/lib/publish/private-response";
import { resolveHostLookupKey } from "@/lib/publish/tenant-host";

export async function GET(request: Request) {
  const env = getPublicEnv();
  const host = request.headers.get("host");
  const onApp = isAppHost(host, {
    appUrl: env.NEXT_PUBLIC_APP_URL,
    rootDomain: env.NEXT_PUBLIC_ROOT_DOMAIN,
  });
  const origin = host
    ? `https://${host.split(":")[0]}`
    : env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  if (onApp) {
    return xml(sitemapXml(["/"], origin.replace(/\/$/, "")));
  }
  const lookup = resolveHostLookupKey(host, env);
  const resolved = lookup ? await resolveHost(lookup) : null;
  if (!resolved) return xml(sitemapXml([], origin));
  if (resolved.passwordEnabled) {
    return xml(sitemapXml([], origin), true);
  }
  const live = await getLiveSiteBySlug(resolved.slug);
  const paths = live?.snapshot.pages.map((page) => page.path) ?? [];
  return xml(sitemapXml(paths, origin));
}

function xml(body: string, protectedSite = false) {
  const cache = protectedSite
    ? privateNoStoreHeaders({ varyCookie: true })
    : {};
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8", ...cache },
  });
}
