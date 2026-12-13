import { getPublicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

/**
 * "Continue with Google" (browser only). Supabase sends the person to Google,
 * then back to /auth/callback (src/app/auth/callback/route.ts), which finishes
 * the login and opens the page given here. A new Google account gets a new
 * Yamouri account, and the dashboard sends it on to the onboarding.
 * An email that already has an account (password or email link) gets Google
 * added to that same account by Supabase.
 */

export type GoogleLoginErrorKey = "googleOff" | "googleFailed";

/** From Supabase's public login settings: is Google switched on? null = can't tell. */
export function googleEnabledIn(settings: unknown): boolean | null {
  if (typeof settings !== "object" || settings === null) return null;
  const external = (settings as { external?: unknown }).external;
  if (typeof external !== "object" || external === null) return null;
  const google = (external as Record<string, unknown>).google;
  return typeof google === "boolean" ? google : null;
}

async function isGoogleEnabled(): Promise<boolean | null> {
  const env = getPublicEnv();
  try {
    const response = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY },
    });
    return response.ok ? googleEnabledIn(await response.json()) : null;
  } catch {
    return null;
  }
}

/**
 * Leaves for Google's page. Returns an error key only when it can't start:
 * "googleOff" while Google isn't switched on in Supabase yet (instead of
 * showing Supabase's raw error page).
 */
export async function startGoogleLogin(nextPath: string): Promise<GoogleLoginErrorKey | null> {
  if ((await isGoogleEnabled()) === false) return "googleOff";
  const callback = new URL("/auth/callback", window.location.origin);
  callback.searchParams.set("next", nextPath);
  const { error } = await createClient().auth.signInWithOAuth({
    provider: "google",
    // Lets people with several Google accounts (or a shared shop phone) pick one.
    options: { redirectTo: callback.toString(), queryParams: { prompt: "select_account" } },
  });
  return error ? "googleFailed" : null;
}
