/**
 * Turns an error from Supabase's login service into the key of a clear message
 * in "Auth.errors" (messages/ar.json and messages/fr.json).
 * Used by the email + password forms (sign-up, login, forgot / new password).
 */
export type PasswordAuthErrorKey =
  | "wrongPassword"
  | "emailTaken"
  | "weakPassword"
  | "samePassword"
  | "emailNotConfirmed"
  | "invalidEmail"
  | "tooManyRequests"
  | "network"
  | "generic";

type AuthErrorLike = { name?: string; status?: number; code?: string };

export function passwordAuthErrorKey(error: AuthErrorLike): PasswordAuthErrorKey {
  if (error.status === 429 || error.code?.includes("rate_limit")) return "tooManyRequests";
  switch (error.code) {
    case "invalid_credentials":
      return "wrongPassword";
    case "user_already_exists":
    case "email_exists":
      return "emailTaken";
    case "weak_password":
      return "weakPassword";
    case "same_password":
      return "samePassword";
    case "email_not_confirmed":
      return "emailNotConfirmed";
    case "email_address_invalid":
      return "invalidEmail";
  }
  // No answer at all: no internet, or Supabase could not be reached.
  if (error.name === "AuthRetryableFetchError" || error.status === 0) return "network";
  return "generic";
}
