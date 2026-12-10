import { getSiteUrl } from "@/lib/env";
import { buildGoogleWallet } from "@/lib/wallet/google/build-link";
import { backToPage, cardFromRequest } from "@/lib/wallet/request-card";
import { getWalletSettings } from "@/lib/wallet/settings";

/**
 * "Add to Google Wallet": sends the customer to Google with their signed card.
 * In test mode it shows (as JSON) the card Google would receive.
 */
export async function GET(request: Request, context: RouteContext<"/api/wallet/google/[slug]">) {
  const { slug } = await context.params;
  const card = await cardFromRequest(slug);
  if (!card) return backToPage(request, slug);

  try {
    const result = await buildGoogleWallet(card, {
      siteUrl: getSiteUrl(),
      settings: getWalletSettings().google,
    });
    if (result.mode === "live") return Response.redirect(result.url, 303);
    return Response.json(
      {
        testMode: true,
        note: "Google Wallet is in TEST mode: add GOOGLE_WALLET_ISSUER_ID and GOOGLE_WALLET_SERVICE_ACCOUNT (see README). This is the card Google would receive.",
        problems: result.problems,
        loyaltyClass: result.loyaltyClass,
        loyaltyObject: result.loyaltyObject,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Google Wallet link could not be built:", error);
    return new Response("The Google Wallet card could not be created. Please try again later.", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}
