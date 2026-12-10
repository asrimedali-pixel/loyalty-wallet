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
  NEXT_PUBLIC_SITE_URL: z.url(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

let cached: PublicEnv | undefined;

export function getPublicEnv(): PublicEnv {
  if (cached) return cached;
  // Each variable is written out in full so Next.js can embed it in the browser code.
  const result = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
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

/** "yoursite.ma" (without https://), used to show a business's public address. */
export function getSiteHost(): string {
  return new URL(getPublicEnv().NEXT_PUBLIC_SITE_URL).host;
}
