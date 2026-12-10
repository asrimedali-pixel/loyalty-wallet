import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getPublicEnv } from "@/lib/env";

let mailer: SupabaseClient | undefined;

/**
 * Asks Supabase to email a login link (plus a code, if your email template shows one).
 * A first-time email gets a new account.
 *
 * Why a separate connection: the normal one (./client.ts) makes "same browser
 * only" links. On a phone the email app often opens links in its own built-in
 * browser, and such a link would then fail. This connection asks for links that
 * work in any browser; the person is logged in wherever they open the link.
 * It only sends the email and keeps no login itself.
 */
export function sendLoginEmail(email: string, redirectTo: string) {
  if (!mailer) {
    const env = getPublicEnv();
    mailer = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        flowType: "implicit",
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: "yamouri-login-email",
      },
    });
  }
  return mailer.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: redirectTo },
  });
}
