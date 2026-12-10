import { getSiteUrl } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public";
import { buildGoogleWallet } from "@/lib/wallet/google/build-link";
import { backToPage, cardFromRequest } from "@/lib/wallet/request-card";
import { getWalletSettings } from "@/lib/wallet/settings";

/**
 * "Add to Google Wallet": sends the customer to Google with their signed card.
 * In test mode it shows (as JSON) the card Google would receive.
 */
export async function GET(request: Request, context: RouteContext<"/api/wallet/google/[slug]">) {
  const { slug } = await context.params;
  const found = await cardFromRequest(slug);
  if (!found) return backToPage(request, slug);

  try {
    const result = await buildGoogleWallet(found.card, {
      siteUrl: getSiteUrl(),
      settings: getWalletSettings().google,
    });
    if (result.mode === "live") {
      // Remember the Google card, so new stamps also update it there.
      const { error } = await createPublicClient().rpc("set_google_object_id", {
        p_serial: found.key.serial,
        p_token: found.key.token,
        p_object_id: result.objectId,
      });
      if (error) console.error("Could not remember the Google Wallet card:", error.message);
      return Response.redirect(result.url, 303);
    }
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
