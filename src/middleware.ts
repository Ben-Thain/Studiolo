import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";
import {
  HOME_ROUTE,
  isAppHost,
  isAppRoute,
  isAuthRoute,
} from "@/lib/auth/routes";
import { resolveHostInMiddleware } from "@/lib/publish/middleware-resolve";
import { METHOD_HEADER } from "@/lib/publish/page-view";
import {
  resolveHostLookupKey,
  TENANT_HEADER,
  TENANT_QUERY,
} from "@/lib/publish/tenant-host";
import {
  PATH_HEADER,
  redirectKeepingCookies,
  updateSession,
} from "@/lib/supabase/middleware";

// Prompt 03: session refresh and auth guards on app hosts and app routes only.
// Prompt 09: tenant-host rewrites for live sites.
export function liveRequestHeaders(request: NextRequest, tenant = false) {
  const headers = new Headers(request.headers);
  headers.delete(PATH_HEADER);
  headers.delete(TENANT_HEADER);
  headers.delete(METHOD_HEADER);
  headers.set(METHOD_HEADER, request.method);
  if (tenant) headers.set(TENANT_HEADER, "1");
  return headers;
}

function nextWithoutClientPath(request: NextRequest) {
  return NextResponse.next({
    request: { headers: liveRequestHeaders(request) },
  });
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

  if (pathname.startsWith("/api/assets/")) {
    return nextWithoutClientPath(request);
  }

  const onAppHost = isAppHost(host, {
    appUrl: env.NEXT_PUBLIC_APP_URL,
    rootDomain: env.NEXT_PUBLIC_ROOT_DOMAIN,
  });

  if (onAppHost && pathname.startsWith("/s/")) {
    const slug = pathname.split("/")[2];
    const response = nextWithoutClientPath(request);
    if (slug) {
      const resolved = await resolveHostInMiddleware(slug);
      if (resolved?.passwordEnabled) {
        response.headers.set("Cache-Control", "private, no-store");
      }
    }
    return response;
  }

  if (!onAppHost) {
    const lookup = resolveHostLookupKey(host, env);
    const resolved = lookup ? await resolveHostInMiddleware(lookup) : null;
    if (!resolved) {
      return new NextResponse(null, { status: 404 });
    }
    if (blockedOnTenantHost(pathname)) {
      return new NextResponse(null, { status: 404 });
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
    return NextResponse.rewrite(url, {
      request: { headers: liveRequestHeaders(request, true) },
    });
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
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml|css|js|map|woff2?)$).*)",
  ],
};
