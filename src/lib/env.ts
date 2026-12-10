import { z } from "zod";

/**
 * Reads and checks the settings from .env.local (or from Vercel in production).
 * If something is missing you get a clear message instead of a mysterious crash.
 *
 * NEXT_PUBLIC_* values are visible in the browser. Never put a secret in one.
 */
const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

let cached: PublicEnv | undefined;

/** The Supabase settings. Works on the server and in the browser. */
export function getPublicEnv(): PublicEnv {
  if (cached) return cached;
  // Each variable is written out in full so Next.js can embed it in the browser code.
  const result = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!result.success) {
    const missing = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    throw new Error(
      `Missing or invalid settings: ${missing}. Copy .env.example to .env.local and fill it in (see README).`,
    );
  }
  cached = result.data;
  return cached;
}

/**
 * The website address, in this order:
 * 1. NEXT_PUBLIC_SITE_URL if you set it (do this once you have your own domain),
 * 2. on Vercel: the project's main address, e.g. https://loyalty-wallet.vercel.app
 *    (Vercel fills this in by itself),
 * 3. on your computer (npm run dev): http://localhost:3000.
 */
export function resolveSiteUrl(values: {
  siteUrl?: string;
  vercelProductionHost?: string;
  nodeEnv?: string;
}): string | undefined {
  if (values.siteUrl) return values.siteUrl;
  if (values.vercelProductionHost) return `https://${values.vercelProductionHost}`;
  if (values.nodeEnv === "development") return "http://localhost:3000";
  return undefined;
}

/** "https://yoursite.ma" (no slash at the end). Server only. */
export function getSiteUrl(): string {
  const url = resolveSiteUrl({
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
    vercelProductionHost:
      process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL,
    nodeEnv: process.env.NODE_ENV,
  });
  const parsed = z.url().safeParse(url);
  if (!parsed.success) {
    throw new Error(
      "Missing or invalid setting: NEXT_PUBLIC_SITE_URL (your website address, e.g. https://your-domain.ma). See README.",
    );
  }
  return new URL(parsed.data).origin;
}

/** "yoursite.ma" (without https://), used to show a business's public address. Server only. */
export function getSiteHost(): string {
  return new URL(getSiteUrl()).host;
}

/**
 * A business's public page: https://yoursite.ma/{slug} for Darija businesses,
 * https://yoursite.ma/fr/{slug} when the business chose French.
 */
export function publicPageUrl(siteUrl: string, slug: string, language: string): string {
  return `${siteUrl}${language === "fr" ? "/fr" : ""}/${slug}`;
}
