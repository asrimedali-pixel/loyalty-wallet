import { getPublicCard } from "@/lib/data/public-card";
import { defaultIconPng } from "@/lib/wallet/images";

/**
 * The card icon for businesses without a logo (the Yamouri "Y").
 * Google Wallet downloads it to show on the card.
 */
export async function GET(_request: Request, context: RouteContext<"/api/wallet/icon/[slug]">) {
  const { slug } = await context.params;
  const card = await getPublicCard(slug);
  if (!card) return new Response("Not found", { status: 404 });

  const png = await defaultIconPng(card.brand_color, 660);
  return new Response(new Uint8Array(png), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600" },
  });
}
