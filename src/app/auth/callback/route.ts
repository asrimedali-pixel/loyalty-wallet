import { NextResponse, type NextRequest } from "next/server";

import { loginPathFor, safeNextPath } from "@/lib/auth/next-path";
import { createClient } from "@/lib/supabase/server";

/**
 * Where Supabase sends people back after "Continue with Google"
 * (see src/lib/auth/google-login.ts):
 *   /auth/callback?code=...&next=/dashboard
 * Turns the one-time code into the login cookie, then opens ?next= (the
 * dashboard, which sends a new account on to the onboarding).
 * The same works for the sign-up confirmation link, if "Confirm email" is ever
 * switched back on in Supabase.
 * Cancelled on Google's page, or anything wrong: back to the login page with a message.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const next = safeNextPath(params.get("next"));
  const code = params.get("code");

  if (code && !params.has("error")) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
    console.error("Google login could not finish:", error.code ?? error.message);
  }

  const login = new URL(loginPathFor(next), request.url);
  login.searchParams.set("error", "google");
  return NextResponse.redirect(login);
}
