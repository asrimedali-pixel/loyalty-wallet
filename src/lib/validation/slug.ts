/**
 * Rules for a business's public web address ("slug"): yoursite.ma/{slug}.
 * The SAME rules are enforced by the database (supabase/migrations), and a
 * test checks that the reserved list below matches the database's list.
 */

export const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;

/** Words used by the app's own pages, so a business can't take them. */
export const RESERVED_SLUGS = [
  "admin", "api", "app", "auth", "login", "logout", "signup", "register",
  "onboarding", "dashboard", "scan", "settings", "account", "billing",
  "pricing", "help", "support", "terms", "privacy", "legal", "about",
  "contact", "blog", "www", "static", "public", "assets", "images", "fonts",
  "ar", "fr", "en", "wallet", "pass", "passes", "apple", "google", "cron", "v1",
] as const;

const reserved = new Set<string>(RESERVED_SLUGS);

export function isReservedSlug(slug: string): boolean {
  return reserved.has(slug);
}

export function isValidSlug(slug: string): boolean {
  return SLUG_PATTERN.test(slug) && !isReservedSlug(slug);
}

/**
 * Suggests an address from a business name: "Café Atlas" -> "cafe-atlas".
 * Arabic-only names give "" (the owner then types the address themselves).
 */
export function slugify(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // remove accents: é -> e
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}
