import "server-only";

import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

import { getPublicEnv } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * Supabase connection for code running on the SERVER (pages, server actions,
 * route handlers), acting as the logged-in user (read from the login cookie).
 * Row Level Security still applies: it sees exactly what that user may see.
 */
export async function createClient() {
  // Read cookies first: during `next build` this tells Next.js the page needs
  // a real visitor, so it skips it instead of running it without settings.
  const cookieStore = await cookies();
  // The Supabase login code reads the clock (to see if the login expired).
  // io() tells Next.js that this happens per request, never in a prebuilt page.
  await io();
  const env = getPublicEnv();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Pages can't write cookies. That's fine: src/proxy.ts refreshes
            // the login cookie on every request before the page runs.
          }
        },
      },
    },
  );
}
