import "server-only";

import { cookies } from "next/headers";

import { cardCookieName, decodeCardKey } from "@/lib/customer/card-cookie";
import { getCardByKey, type MyCard } from "@/lib/data/public-card";
import { SLUG_PATTERN } from "@/lib/validation/slug";

/**
 * For the wallet download links: the card this browser holds for this
 * business (from its cookie), or null.
 */
export async function cardFromRequest(slug: string): Promise<MyCard | null> {
  if (!SLUG_PATTERN.test(slug)) return null;
  const key = decodeCardKey((await cookies()).get(cardCookieName(slug))?.value);
  if (!key) return null;
  const card = await getCardByKey(key);
  return card?.slug === slug ? card : null;
}

/** Back to the business page (e.g. the cookie is gone: the customer signs up again). */
export function backToPage(request: Request, slug: string): Response {
  const target = SLUG_PATTERN.test(slug) ? `/${slug}` : "/";
  return Response.redirect(new URL(target, request.url), 303);
}
