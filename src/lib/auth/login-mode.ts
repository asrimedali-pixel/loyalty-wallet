/**
 * How the "Receive a link by email" option works (the main login is email +
 * password, see src/app/[locale]/login).
 *
 * - "link" (default): the email contains a link; tapping it logs you in.
 *   Works with Supabase's built-in emails, no setup needed.
 * - "code": it also asks for the 6-digit code from the email.
 *   Only turn this on once you have your own email sender (SMTP) and have pasted
 *   supabase/templates/login-code.html into Supabase, because Supabase's
 *   built-in emails don't contain a code.
 *
 * Switch with NEXT_PUBLIC_LOGIN_WITH_CODE=true (in .env.local or on Vercel),
 * then redeploy.
 */
export type LoginMode = "link" | "code";

export function loginModeFrom(setting: string | undefined): LoginMode {
  return setting?.trim().toLowerCase() === "true" ? "code" : "link";
}

export const LOGIN_MODE: LoginMode = loginModeFrom(process.env.NEXT_PUBLIC_LOGIN_WITH_CODE);
