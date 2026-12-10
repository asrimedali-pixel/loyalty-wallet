import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { cookies } from "next/headers";

import { cardCookieName, decodeCardKey, type CardKey } from "@/lib/customer/card-cookie";
import type { Database } from "@/lib/supabase/database.types";
import { createPublicClient } from "@/lib/supabase/public";
import { SLUG_PATTERN } from "@/lib/validation/slug";

type Functions = Database["public"]["Functions"];
export type PublicCard = Functions["get_public_card"]["Returns"][number];
export type MyCard = Functions["get_my_card"]["Returns"][number];

/** Cache label for one business's public card. Saving the card design clears it. */
export function publicCardTag(slug: string): string {
  return `public-card:${slug}`;
}

/**
 * The business's card design, for the public page. Kept in the server's cache
 * for a few minutes (a QR scan opens the page instantly), and refreshed at
 * once when the owner saves a change.
 */
export async function getPublicCard(slug: string): Promise<PublicCard | null> {
  "use cache";
  cacheTag(publicCardTag(slug));
  cacheLife("minutes");

  if (!SLUG_PATTERN.test(slug)) return null;
  const { data, error } = await createPublicClient().rpc("get_public_card", { p_slug: slug });
  if (error) throw new Error(`Could not load the public card: ${error.message}`);
  return data[0] ?? null;
}

/** One card, read with its serial number + secret token. */
export async function getCardByKey(key: CardKey): Promise<MyCard | null> {
  const { data, error } = await createPublicClient().rpc("get_my_card", {
    p_serial: key.serial,
    p_token: key.token,
  });
  if (error) throw new Error(`Could not load the card: ${error.message}`);
  return data[0] ?? null;
}

/** The card this browser holds for this business (from the cookie), if any. */
export async function getMyCardForSlug(slug: string): Promise<MyCard | null> {
  const key = decodeCardKey((await cookies()).get(cardCookieName(slug))?.value);
  if (!key) return null;
  const card = await getCardByKey(key);
  return card?.slug === slug ? card : null;
}
