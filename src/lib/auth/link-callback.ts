/**
 * After someone taps the link in a login (or "forgot password") email,
 * Supabase sends them back to our site with the result in the address, after the "#":
 *   success: /login/callback#access_token=...&refresh_token=...&type=magiclink
 *   password reset: the same, with type=recovery
 *   failure: /login/callback#error=access_denied&error_code=otp_expired&...
 * (Errors can also arrive after the "?".) This reads that address.
 */
export type LinkCallbackResult =
  | { kind: "session"; accessToken: string; refreshToken: string; recovery: boolean }
  | { kind: "error"; code: string }
  | { kind: "empty" };

export function readLinkCallback(hash: string, search: string): LinkCallbackResult {
  const fragment = new URLSearchParams(hash.replace(/^#/, ""));
  const query = new URLSearchParams(search.replace(/^\?/, ""));

  const errorCode =
    fragment.get("error_code") ?? query.get("error_code") ?? fragment.get("error") ?? query.get("error");
  if (errorCode) return { kind: "error", code: errorCode };

  const accessToken = fragment.get("access_token");
  const refreshToken = fragment.get("refresh_token");
  if (accessToken && refreshToken) {
    return { kind: "session", accessToken, refreshToken, recovery: fragment.get("type") === "recovery" };
  }

  return { kind: "empty" };
}

/** True when the "#" part of an address holds a login result (or a login error). */
export function hasLinkCallback(hash: string): boolean {
  const fragment = new URLSearchParams(hash.replace(/^#/, ""));
  return fragment.has("access_token") || fragment.has("error_code");
}
