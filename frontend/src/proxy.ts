import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import {
  isSupabaseConfigured,
  supabasePublishableKey,
  supabaseUrl,
} from "@/lib/supabase/config";

/**
 * Refreshes the Supabase session before a request renders, so server
 * components never read an expired access token. Requests without a session
 * cookie return immediately, which keeps anonymous traffic on the static path.
 *
 * `/dashboard` is guarded here as well as in its layout: this response is a
 * real redirect, so an anonymous visitor never sees the dashboard chrome paint
 * before the layout's redirect takes effect mid-stream.
 */
export async function proxy(request: NextRequest) {
  const needsSession = request.nextUrl.pathname.startsWith("/dashboard");

  function redirectToLogin() {
    const url = request.nextUrl.clone();
    const next = `${url.pathname}${url.search}`;
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", next);
    return NextResponse.redirect(url);
  }

  if (!isSupabaseConfigured) {
    return NextResponse.next();
  }

  const hasSessionCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"));

  if (!hasSessionCookie) {
    return needsSession ? redirectToLogin() : NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const isHttps =
    request.headers.get("x-forwarded-proto") === "https" ||
    request.nextUrl.protocol === "https:";
  const iframeCookieOptions = isHttps
    ? { sameSite: "none" as const, secure: true, partitioned: true }
    : undefined;

  /**
   * Expire the stored session. A refresh token the project has already retired
   * (rotated by another tab, revoked, or issued against an older key set) is
   * rejected forever, so keeping the cookies makes every navigation repeat the
   * same rejected refresh. The attributes must match how they were written,
   * otherwise a `Partitioned` cookie survives a plain deletion.
   */
  function clearSessionCookies(target: NextResponse) {
    for (const cookie of request.cookies.getAll()) {
      if (!cookie.name.startsWith("sb-") || !cookie.name.includes("auth-token")) {
        continue;
      }
      target.cookies.set(cookie.name, "", {
        path: "/",
        maxAge: 0,
        ...iframeCookieOptions,
      });
    }
  }

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookieOptions: iframeCookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        // Cookies must be written to both the forwarded request (so this
        // render sees them) and the response (so the browser stores them).
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(
            name,
            value,
            iframeCookieOptions ? { ...options, ...iframeCookieOptions } : options,
          );
        }
      },
    },
  });

  // Verifies (and, if needed, refreshes) the session while the response can
  // still be modified. Without this call the refreshed cookies are lost.
  const { data: claims } = await supabase.auth.getClaims();

  if (needsSession && !claims) {
    const redirect = redirectToLogin();
    // The rejected refresh already deleted its cookies on `response`. A fresh
    // redirect would drop those deletions, so they are carried over and the
    // session is expired explicitly in case no refresh was attempted at all.
    for (const cookie of response.cookies.getAll()) {
      redirect.cookies.set(cookie);
    }
    clearSessionCookies(redirect);
    return redirect;
  }

  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    // Everything except Next internals and static files in /public.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|avif|ico|css|js|map|woff|woff2)$).*)",
  ],
};
