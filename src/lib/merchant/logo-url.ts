import { getPublicEnv } from "@/lib/env";

/**
 * Logos must come from our own Supabase storage ("logos" bucket). A business
 * owner could otherwise save any web address as their logo and make our
 * server (or Google) download it. Anything else is treated as "no logo".
 */
export function isTrustedLogoUrl(url: string, supabaseUrl: string): boolean {
  const prefix = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/logos/`;
  return url.startsWith(prefix) && !url.slice(prefix.length).includes("..");
}

export function trustedLogoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return isTrustedLogoUrl(url, getPublicEnv().NEXT_PUBLIC_SUPABASE_URL) ? url : null;
}
