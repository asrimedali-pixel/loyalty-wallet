import { LOCALE_PREFIXES } from "@/i18n/routing";

/**
 * Where to go after "Continue with Google" (the ?next= of /auth/callback).
 * Only a page of this site is accepted, never another website: otherwise a
 * fake link could log someone in and then send them to a look-alike site.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  // Spaces, tabs and other control characters: browsers ignore some of them.
  if (/[\s\u0000-\u001f\u007f]/.test(next)) return fallback;
  return next;
}

/** The login page in the language of `path`: "/fr/dashboard" -> "/fr/login". */
export function loginPathFor(path: string): string {
  const prefix = Object.values(LOCALE_PREFIXES).find((p) => path === p || path.startsWith(`${p}/`));
  return `${prefix ?? ""}/login`;
}
