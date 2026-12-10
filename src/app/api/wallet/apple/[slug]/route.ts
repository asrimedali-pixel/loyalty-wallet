import { getSiteUrl } from "@/lib/env";
import { buildApplePass } from "@/lib/wallet/apple/build-pass";
import { backToPage, cardFromRequest } from "@/lib/wallet/request-card";
import { getWalletSettings } from "@/lib/wallet/settings";

/**
 * "Add to Apple Wallet": sends the customer's card as a .pkpass file.
 * On an iPhone, Safari then shows the card with an "Add" button.
 */
export async function GET(request: Request, context: RouteContext<"/api/wallet/apple/[slug]">) {
  const { slug } = await context.params;
  const card = await cardFromRequest(slug);
  if (!card) return backToPage(request, slug);

  const settings = getWalletSettings().apple;
  try {
    const pass = await buildApplePass(card, { siteUrl: getSiteUrl(), settings });
    return new Response(new Uint8Array(pass), {
      headers: {
        "Content-Type": "application/vnd.apple.pkpass",
        "Content-Disposition": `attachment; filename="${slug}${settings.mode === "live" ? "" : "-TEST"}.pkpass"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Apple Wallet card could not be built:", error);
    return new Response("The Apple Wallet card could not be created. Please try again later.", {
      status: 500,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}
