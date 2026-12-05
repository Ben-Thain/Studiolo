import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";
import {
  HOME_ROUTE,
  isAppHost,
  isAppRoute,
  isAuthRoute,
} from "@/lib/auth/routes";
import { resolveHost } from "@/lib/publish/host-map";
import { METHOD_HEADER } from "@/lib/publish/page-view";
import {
  BASE_PATH_HEADER,
  CLIENT_HOST_HEADER,
  resolveHostLookupKey,
  SLUG_HEADER,
  TENANT_HEADER,
  TENANT_QUERY,
} from "@/lib/publish/tenant-host";
import { rejectsNextImageSource } from "@/lib/publish/optimizer-guard";
import {
  PATH_HEADER,
  redirectKeepingCookies,
  updateSession,
} from "@/lib/supabase/middleware";

// Prompt 03: session refresh and auth guards on app hosts and app routes only.
// Prompt 09: tenant-host rewrites for live sites.
export function liveRequestHeaders(
  request: NextRequest,
  options: { tenant?: boolean; basePath?: string } = {},
) {
  const headers = new Headers(request.headers);
  headers.delete(PATH_HEADER);
  headers.delete(TENANT_HEADER);
  headers.delete(METHOD_HEADER);
  headers.delete(SLUG_HEADER);
  headers.delete(BASE_PATH_HEADER);
  headers.delete(CLIENT_HOST_HEADER);
  headers.set(METHOD_HEADER, request.method);
  const slug = request.nextUrl.pathname.match(/^\/s\/([^/]+)/)?.[1];
  if (slug) headers.set(SLUG_HEADER, slug);
  if (options.tenant) headers.set(TENANT_HEADER, "1");
  if (options.basePath !== undefined) {
    headers.set(BASE_PATH_HEADER, options.basePath);
  }
  return headers;
}

function isVersionedMetaAsset(pathname: string): boolean {
  return (
    pathname.endsWith("/icon") ||
    pathname.endsWith("/opengraph-image") ||
    pathname === "/icon" ||
    pathname === "/opengraph-image"
  );
}

function privateNoStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.delete("Vercel-Cache-Tag");
}

function rscPreflightRedirect(
  request: NextRequest,
  onAppHost: boolean,
): NextResponse | null {
  if (request.headers.get("RSC") !== "1") return null;
  if (request.nextUrl.searchParams.has("_rsc")) return null;
  const url = request.nextUrl.clone();
  const tenantRewrite =
    !onAppHost &&
    url.pathname.startsWith("/s/") &&
    url.searchParams.has(TENANT_QUERY);
  if (tenantRewrite) {
    const rest = url.pathname.replace(/^\/s\/[^/]+/, "");
    url.pathname = rest || "/";
  }
  url.searchParams.delete(TENANT_QUERY);
  url.searchParams.set("_rsc", "");
  const response = NextResponse.redirect(url, 307);
  privateNoStore(response);
  response.headers.set("x-studiolo-rsc-preflight", "1");
  return response;
}

function applyLiveHtmlCache(
  request: NextRequest,
  response: NextResponse,
  resolved: { siteId: string; slug: string; passwordEnabled: boolean },
) {
  const { pathname } = request.nextUrl;
  if (isVersionedMetaAsset(pathname)) return;
  if (resolved.passwordEnabled) {
    privateNoStore(response);
    return;
  }
  // Do not set shared CDN cache headers on middleware continuations. Next may
  // turn the request into a 307 RSC flight and copy them onto the redirect.
}

function nextWithoutClientPath(
  request: NextRequest,
  options: { tenant?: boolean; basePath?: string } = {},
) {
  return NextResponse.next({
    request: { headers: liveRequestHeaders(request, options) },
  });
}

function tenantLiveHeaders(
  request: NextRequest,
  resolved: { slug: string },
  host: string | null,
) {
  const headers = liveRequestHeaders(request, {
    tenant: true,
    basePath: "",
  });
  const clientHost = host?.split(":")[0]?.trim();
  if (clientHost) headers.set(CLIENT_HOST_HEADER, clientHost);
  headers.set(SLUG_HEADER, resolved.slug);
  return headers;
}

/** App screens and APIs are not served on a tenant or custom host. */
export function blockedOnTenantHost(pathname: string): boolean {
  if (pathname.startsWith("/api/assets/")) return false;
  if (pathname.startsWith("/api/")) return true;
  if (pathname === "/") return false;
  return isAppRoute(pathname);
}

export async function middleware(request: NextRequest) {
  const env = getPublicEnv();
  const host = request.headers.get("host");
  const { pathname, search } = request.nextUrl;

  const onAppHost = isAppHost(host, {
    appUrl: env.NEXT_PUBLIC_APP_URL,
    rootDomain: env.NEXT_PUBLIC_ROOT_DOMAIN,
  });

  const rscRedirect = rscPreflightRedirect(request, onAppHost);

  if (pathname === "/_next/image") {
    const src = request.nextUrl.searchParams.get("url") ?? "";
    if (rejectsNextImageSource(src, request.nextUrl.origin)) {
      return new NextResponse("Published assets cannot use the optimizer", {
        status: 400,
      });
    }
  }

  if (pathname.startsWith("/api/assets/")) {
    return nextWithoutClientPath(request);
  }

  if (rscRedirect) {
    const tenantRewrite =
      !onAppHost &&
      pathname.startsWith("/s/") &&
      request.nextUrl.searchParams.has(TENANT_QUERY);
    if (onAppHost && pathname.startsWith("/s/")) return rscRedirect;
    if (!onAppHost && !blockedOnTenantHost(pathname)) return rscRedirect;
    if (tenantRewrite) return rscRedirect;
  }

  if (onAppHost && pathname.startsWith("/s/")) {
    if (
      request.nextUrl.searchParams.has(TENANT_QUERY) &&
      request.headers.get(TENANT_HEADER) !== "1"
    ) {
      const url = request.nextUrl.clone();
      url.searchParams.delete(TENANT_QUERY);
      const slug = pathname.split("/")[2];
      return NextResponse.rewrite(url, {
        request: {
          headers: liveRequestHeaders(request, {
            basePath: slug ? `/s/${slug}` : undefined,
          }),
        },
      });
    }
    const slug = pathname.split("/")[2];
    const response = nextWithoutClientPath(request, {
      basePath: slug ? `/s/${slug}` : undefined,
    });
    if (slug) {
      const resolved = await resolveHost(slug);
      if (resolved) applyLiveHtmlCache(request, response, resolved);
    }
    return response;
  }

  if (!onAppHost) {
    if (
      request.headers.get("RSC") === "1" &&
      !request.nextUrl.searchParams.has("_rsc") &&
      !blockedOnTenantHost(pathname)
    ) {
      return rscPreflightRedirect(request, onAppHost)!;
    }
    const lookup = resolveHostLookupKey(host, env);
    const resolved = lookup ? await resolveHost(lookup) : null;
    if (!resolved || blockedOnTenantHost(pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = "/s/__none";
      url.search = "";
      const headers = liveRequestHeaders(request, {
        tenant: true,
        basePath: "",
      });
      headers.set(SLUG_HEADER, "__none");
      return NextResponse.rewrite(url, { request: { headers } });
    }

    const url = request.nextUrl.clone();
    const extra =
      pathname === "/"
        ? ""
        : pathname.endsWith("/")
          ? pathname.slice(0, -1)
          : pathname;
    url.pathname = `/s/${resolved.slug}${extra}`;
    url.searchParams.set(TENANT_QUERY, "1");
    const headers = tenantLiveHeaders(request, resolved, host);
    const response = NextResponse.rewrite(url, { request: { headers } });
    applyLiveHtmlCache(request, response, resolved);
    return response;
  }

  if (!isAppRoute(pathname)) return nextWithoutClientPath(request);

  const { response, user } = await updateSession(request);
  if (pathname.includes("/preview/")) {
    response.headers.set("Cache-Control", "private, no-store");
  }

  if (!user && isAuthRoute(pathname)) {
    const nextAction = request.headers.get("next-action");
    if (nextAction?.trim()) {
      return response;
    }
    const login = new URL("/login", request.url);
    login.search = "";
    login.searchParams.set("next", `${pathname}${search}`);
    return redirectKeepingCookies(response, login);
  }

  if (user && pathname === "/") {
    const home = new URL(HOME_ROUTE, request.url);
    home.search = "";
    return redirectKeepingCookies(response, home);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml|css|js|map|woff2?)$).*)",
  ],
};
