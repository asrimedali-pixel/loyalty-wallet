import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getPublicEnv } from "@/lib/env";

let mailer: SupabaseClient | undefined;

/**
 * Why a separate connection for emails: the normal one (./client.ts) makes
 * "same browser only" links. On a phone the email app often opens links in its
 * own built-in browser, and such a link would then fail. This connection asks
 * for links that work in any browser; the person is logged in wherever they
 * open the link (see src/app/[locale]/login/callback). It only sends emails
 * and keeps no login itself.
 */
function getMailer(): SupabaseClient {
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
  return mailer;
}

/**
 * Asks Supabase to email a login link (plus a code, if your email template shows one).
 * A first-time email gets a new account.
 */
export function sendLoginEmail(email: string, redirectTo: string) {
  return getMailer().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: redirectTo },
  });
}

/**
 * "Forgot password?": Supabase emails a link that logs the person in, then the
 * callback page opens the "new password" page. Says nothing about whether the
 * email has an account (so nobody can test which emails are customers).
 */
export function sendPasswordResetEmail(email: string, redirectTo: string) {
  return getMailer().auth.resetPasswordForEmail(email, { redirectTo });
}
