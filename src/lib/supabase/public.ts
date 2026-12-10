import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getPublicEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Database client for visitors who are not logged in (the public customer
 * page and the wallet downloads). It uses only the public key and no cookies,
 * so it can reach nothing but the public functions (get_public_card,
 * join_program, get_my_card).
 */
export function createPublicClient() {
  const env = getPublicEnv();
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
