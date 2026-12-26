import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";
import {
  HOME_ROUTE,
  isAppHost,
  isAppRoute,
  isAuthRoute,
} from "@/lib/auth/routes";
import {
  gateCookieName,
  readGateCookieFromHeader,
  verifyGateCookieValue,
} from "@/lib/publish/gate-cookie";
import { readGateSecret } from "@/lib/publish/gate-secret";
import { resolveSiteGate } from "@/lib/publish/gate-state";
import { resolveHost } from "@/lib/publish/host-map";
import {
  applyClientLinkHeaders,
  isClientLinkAppPath,
  isClientLinkTenantPath,
} from "@/lib/client-links/headers";
import { applyPrivateNoStore } from "@/lib/publish/private-response";
import { METHOD_HEADER } from "@/lib/publish/page-view";
import {
  BASE_PATH_HEADER,
  CLIENT_HOST_HEADER,
  GATE_REWRITE_HEADER,
  GATE_UNLOCKED_HEADER,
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
// Prompt 10: password gate rewrites for protected sites.
export function liveRequestHeaders(
  request: NextRequest,
  options: { tenant?: boolean; basePath?: string; gateUnlocked?: boolean } = {},
) {
  const headers = new Headers(request.headers);
  headers.delete(PATH_HEADER);
  headers.delete(TENANT_HEADER);
  headers.delete(METHOD_HEADER);
  headers.delete(SLUG_HEADER);
  headers.delete(BASE_PATH_HEADER);
  headers.delete(CLIENT_HOST_HEADER);
  headers.delete(GATE_UNLOCKED_HEADER);
  headers.delete(GATE_REWRITE_HEADER);
  headers.set(METHOD_HEADER, request.method);
  const slug = request.nextUrl.pathname.match(/^\/s\/([^/]+)/)?.[1];
  if (slug) headers.set(SLUG_HEADER, slug);
  if (options.tenant) headers.set(TENANT_HEADER, "1");
  if (options.basePath !== undefined) {
    headers.set(BASE_PATH_HEADER, options.basePath);
  }
  if (options.gateUnlocked) headers.set(GATE_UNLOCKED_HEADER, "1");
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

function privateNoStore(response: NextResponse, varyCookie = false) {
  applyPrivateNoStore(response.headers, { varyCookie });
}

function stampClientLink(
  response: NextResponse,
  pathname: string,
  onAppHost: boolean,
) {
  if (
    onAppHost ? isClientLinkAppPath(pathname) : isClientLinkTenantPath(pathname)
  ) {
    applyClientLinkHeaders(response.headers);
  }
  return response;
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
    privateNoStore(response, true);
    return;
  }
  // Do not set shared CDN cache headers on middleware continuations. Next may
  // turn the request into a 307 RSC flight and copy them onto the redirect.
}

function nextWithoutClientPath(
  request: NextRequest,
  options: {
    tenant?: boolean;
    basePath?: string;
    gateUnlocked?: boolean;
  } = {},
) {
  return NextResponse.next({
    request: { headers: liveRequestHeaders(request, options) },
  });
}

function tenantLiveHeaders(
  request: NextRequest,
  resolved: { slug: string },
  host: string | null,
  gateUnlocked = false,
) {
  const headers = liveRequestHeaders(request, {
    tenant: true,
    basePath: "",
    gateUnlocked,
  });
  const clientHost = host?.split(":")[0]?.trim();
  if (clientHost) headers.set(CLIENT_HOST_HEADER, clientHost);
  headers.set(SLUG_HEADER, resolved.slug);
  return headers;
}

function gateNextForRequest(
  request: NextRequest,
  slug: string,
  tenantStyle: boolean,
): string {
  const { pathname, search } = request.nextUrl;
  if (tenantStyle) {
    const rest = pathname.replace(/^\/s\/[^/]+/, "") || "/";
    return `${rest}${search}`;
  }
  return `${pathname}${search}`;
}

async function gateCookieValid(
  request: NextRequest,
  resolved: {
    siteId: string;
    slug: string;
    gateVersion: number;
    passwordEnabled: boolean;
  },
): Promise<boolean> {
  const gate = await resolveSiteGate(resolved.siteId, resolved.slug);
  if (!gate.passwordEnabled) return false;
  const secret = readGateSecret();
  if (!secret) return false;
  const fromJar = request.cookies.get(gateCookieName(resolved.siteId))?.value;
  const raw =
    fromJar ??
    readGateCookieFromHeader(request.headers.get("cookie"), resolved.siteId);
  if (!raw) return false;
  return await verifyGateCookieValue(
    raw,
    resolved.siteId,
    Number(gate.gateVersion),
    secret,
  );
}

function rewriteToGate(
  request: NextRequest,
  resolved: { slug: string },
  headers: Headers,
  nextPath: string,
) {
  const url = request.nextUrl.clone();
  url.pathname = `/gate/${resolved.slug}`;
  url.search = "";
  url.searchParams.set("next", nextPath);
  url.searchParams.set("_gate", "1");
  headers.set(GATE_REWRITE_HEADER, "1");
  const response = NextResponse.rewrite(url, { request: { headers } });
  privateNoStore(response, true);
  return response;
}

function rewriteToProtected(
  request: NextRequest,
  resolved: { slug: string },
  headers: Headers,
  extraPath: string,
) {
  const url = request.nextUrl.clone();
  url.pathname = `/p/${resolved.slug}${extraPath}`;
  url.searchParams.delete(TENANT_QUERY);
  url.searchParams.set("_unlocked", "1");
  const response = NextResponse.rewrite(url, { request: { headers } });
  privateNoStore(response, true);
  return response;
}

/** App screens and APIs are not served on a tenant or custom host. */
function tenantPublicApi(pathname: string): boolean {
  if (pathname === "/api/forms/submit") return true;
  if (pathname.startsWith("/api/client-room/")) return true;
  return false;
}

export function blockedOnTenantHost(pathname: string): boolean {
  if (pathname.startsWith("/api/assets/")) return false;
  if (pathname.startsWith("/api/gate")) return false;
  if (pathname.startsWith("/api/views")) return false;
  if (tenantPublicApi(pathname)) return false;
  if (pathname.startsWith("/api/")) return true;
  if (pathname === "/") return false;
  return isAppRoute(pathname);
}

function isLiveMetaRoute(pathname: string, slug: string): boolean {
  if (isVersionedMetaAsset(pathname)) return true;
  return (
    pathname === `/s/${slug}/icon` ||
    pathname === `/s/${slug}/opengraph-image` ||
    pathname.startsWith(`/s/${slug}/icon?`) ||
    pathname.startsWith(`/s/${slug}/opengraph-image?`)
  );
}

function rewriteToPublicLive(
  request: NextRequest,
  resolved: { slug: string },
  headers: Headers,
  extraPath: string,
  tenantQuery: boolean,
) {
  const url = request.nextUrl.clone();
  url.pathname = `/s/${resolved.slug}${extraPath}`;
  if (tenantQuery) url.searchParams.set(TENANT_QUERY, "1");
  else url.searchParams.delete(TENANT_QUERY);
  return NextResponse.rewrite(url, { request: { headers } });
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

  if (
    pathname === "/api/gate" ||
    pathname === "/api/views" ||
    pathname === "/api/forms/submit" ||
    pathname.startsWith("/api/client-room/")
  ) {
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
    const slug = pathname.split("/")[2];
    if (!slug) {
      return nextWithoutClientPath(request);
    }
    const resolved = await resolveHost(slug);
    const tenantPass =
      request.nextUrl.searchParams.has(TENANT_QUERY) &&
      request.headers.get(TENANT_HEADER) !== "1";
    const extraPath = pathname.replace(/^\/s\/[^/]+/, "") || "";

    if (resolved?.passwordEnabled) {
      const unlocked = await gateCookieValid(request, resolved);
      const clientHost =
        request.headers.get("x-forwarded-host")?.split(":")[0]?.trim() ??
        request.headers.get(CLIENT_HOST_HEADER)?.split(":")[0]?.trim() ??
        null;
      if (unlocked) {
        const headers = tenantPass
          ? tenantLiveHeaders(request, resolved, clientHost, true)
          : liveRequestHeaders(request, {
              basePath: `/s/${slug}`,
              gateUnlocked: true,
            });
        headers.set(SLUG_HEADER, slug);
        const response = isLiveMetaRoute(pathname, slug)
          ? rewriteToPublicLive(
              request,
              resolved,
              headers,
              extraPath,
              tenantPass,
            )
          : rewriteToProtected(request, resolved, headers, extraPath);
        privateNoStore(response, true);
        applyLiveHtmlCache(request, response, resolved);
        return stampClientLink(response, pathname, true);
      }
      const headers = tenantPass
        ? tenantLiveHeaders(request, resolved, clientHost)
        : liveRequestHeaders(request, { basePath: `/s/${slug}` });
      headers.set(SLUG_HEADER, slug);
      const nextPath = gateNextForRequest(request, slug, tenantPass);
      return stampClientLink(
        rewriteToGate(request, resolved, headers, nextPath),
        pathname,
        true,
      );
    }

    if (tenantPass) {
      const url = request.nextUrl.clone();
      url.searchParams.delete(TENANT_QUERY);
      return NextResponse.rewrite(url, {
        request: {
          headers: liveRequestHeaders(request, {
            basePath: `/s/${slug}`,
          }),
        },
      });
    }
    const response = nextWithoutClientPath(request, {
      basePath: `/s/${slug}`,
    });
    if (resolved) applyLiveHtmlCache(request, response, resolved);
    return stampClientLink(response, pathname, true);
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

    const extra =
      pathname === "/"
        ? ""
        : pathname.endsWith("/")
          ? pathname.slice(0, -1)
          : pathname;

    if (resolved.passwordEnabled) {
      const unlocked = await gateCookieValid(request, resolved);
      const headers = tenantLiveHeaders(request, resolved, host, unlocked);
      if (unlocked) {
        const response = isLiveMetaRoute(pathname, resolved.slug)
          ? rewriteToPublicLive(request, resolved, headers, extra, true)
          : rewriteToProtected(request, resolved, headers, extra);
        privateNoStore(response, true);
        applyLiveHtmlCache(request, response, resolved);
        return stampClientLink(response, pathname, false);
      }
      const nextPath = `${pathname}${search}`;
      return stampClientLink(
        rewriteToGate(request, resolved, headers, nextPath),
        pathname,
        false,
      );
    }

    const url = request.nextUrl.clone();
    url.pathname = `/s/${resolved.slug}${extra}`;
    url.searchParams.set(TENANT_QUERY, "1");
    const headers = tenantLiveHeaders(request, resolved, host);
    const response = NextResponse.rewrite(url, { request: { headers } });
    applyLiveHtmlCache(request, response, resolved);
    return stampClientLink(response, pathname, false);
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
