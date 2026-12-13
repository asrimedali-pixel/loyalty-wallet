import createIntlMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";

import { LOCALE_PREFIXES, routing } from "@/i18n/routing";
import { refreshSession } from "@/lib/supabase/proxy";

/**
 * Runs before every page. It:
 *  1. picks the language (Darija by default, French if the visitor chose it),
 *  2. keeps the login cookie fresh,
 *  3. sends logged-out visitors away from private pages, and logged-in
 *     visitors away from the login page.
 * Pages still check permissions themselves; this is the first gate only.
 */

const handleI18n = createIntlMiddleware({
  ...routing,
  // Remember a language choice for a year.
  localeCookie: { maxAge: 60 * 60 * 24 * 365 },
});

/** Pages that need a login. */
const PRIVATE_PATHS = ["/dashboard", "/onboarding", "/admin"];
/** Pages only for people who are NOT logged in. (Not /login/callback: the email link must always work.) */
const GUEST_ONLY_PATHS = ["/login", "/signup"];

function startsWithAny(pathname: string, prefixes: string[]) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/** "/fr/dashboard" -> { prefix: "/fr", path: "/dashboard" } */
function splitLocalePrefix(pathname: string) {
  for (const prefix of Object.values(LOCALE_PREFIXES)) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return { prefix, path: pathname.slice(prefix.length) || "/" };
    }
  }
  return { prefix: "", path: pathname };
}

function redirectKeepingCookies(request: NextRequest, from: NextResponse, to: string) {
  const redirect = NextResponse.redirect(new URL(to, request.url));
  from.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
  return redirect;
}

export async function proxy(request: NextRequest) {
  // Darija first: ignore the phone's language setting. Only an explicit choice
  // (the language switcher, remembered in a cookie) changes the language.
  const headers = new Headers(request.headers);
  headers.delete("accept-language");
  const response = handleI18n(new NextRequest(request, { headers }));

  const { userId } = await refreshSession(request, response);

  // next-intl already decided to redirect (e.g. /ar/x -> /x): keep that.
  if (response.headers.has("location")) return response;

  const { prefix, path } = splitLocalePrefix(request.nextUrl.pathname);

  if (!userId && startsWithAny(path, PRIVATE_PATHS)) {
    return redirectKeepingCookies(request, response, `${prefix}/login`);
  }
  if (userId && GUEST_ONLY_PATHS.includes(path)) {
    return redirectKeepingCookies(request, response, `${prefix}/dashboard`);
  }
  return response;
}

export const config = {
  // Skip API routes, the auth link handler, Next.js internals and files (logo.png, ...).
  matcher: ["/((?!api|auth|_next|_vercel|.*\\..*).*)"],
};
