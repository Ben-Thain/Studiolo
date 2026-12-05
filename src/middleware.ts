import { NextResponse, type NextRequest } from "next/server";
import { getPublicEnv } from "@/lib/env";
import {
  HOME_ROUTE,
  isAppHost,
  isAppRoute,
  isAuthRoute,
} from "@/lib/auth/routes";
import { resolveHostInMiddleware } from "@/lib/publish/middleware-resolve";
import { resolveHostLookupKey } from "@/lib/publish/tenant-host";
import {
  redirectKeepingCookies,
  updateSession,
} from "@/lib/supabase/middleware";

// Prompt 03: session refresh and auth guards on app hosts and app routes only.
// Prompt 09: tenant-host rewrites for live sites.
export async function middleware(request: NextRequest) {
  const env = getPublicEnv();
  const host = request.headers.get("host");
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith("/api/assets/")) {
    return NextResponse.next();
  }

  const onAppHost = isAppHost(host, {
    appUrl: env.NEXT_PUBLIC_APP_URL,
    rootDomain: env.NEXT_PUBLIC_ROOT_DOMAIN,
  });

  if (onAppHost && pathname.startsWith("/s/")) {
    const slug = pathname.split("/")[2];
    const response = NextResponse.next();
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
    if (lookup) {
      const resolved = await resolveHostInMiddleware(lookup);
      if (resolved) {
        const url = request.nextUrl.clone();
        const extra =
          pathname === "/"
            ? ""
            : pathname.endsWith("/")
              ? pathname.slice(0, -1)
              : pathname;
        url.pathname = `/s/${resolved.slug}${extra}`;
        return NextResponse.rewrite(url);
      }
    }
    return NextResponse.next();
  }

  if (!isAppRoute(pathname)) return NextResponse.next();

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
