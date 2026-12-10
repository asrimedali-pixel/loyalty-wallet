import "server-only";

import { trustedLogoUrl } from "@/lib/merchant/logo-url";
import { walletCardContent, type WalletCardData } from "../card-content";
import type { GoogleSettings } from "../settings";
import { googleIds, googleLoyaltyClass, googleLoyaltyObject } from "./objects";
import { googleSaveUrl } from "./save-link";

export type GoogleWalletResult =
  | { mode: "live"; url: string }
  | { mode: "test"; problems: string[]; loyaltyClass: object; loyaltyObject: object };

/**
 * Live mode: the signed "Add to Google Wallet" link.
 * Test mode: the card Google WOULD receive (nothing is sent to Google).
 */
export async function buildGoogleWallet(
  card: WalletCardData,
  options: { siteUrl: string; settings: GoogleSettings },
): Promise<GoogleWalletResult> {
  const { settings, siteUrl } = options;
  const issuerId = settings.mode === "live" ? settings.issuerId : "TEST_ISSUER";
  const content = walletCardContent(card, { siteUrl, testMode: settings.mode !== "live" });
  const { classId, objectId } = googleIds(issuerId, card.merchant_id, card.serial_number);
  // Google downloads the logo itself, so it must be a public https address.
  const logoUrl = trustedLogoUrl(card.logo_url) ?? `${siteUrl}/api/wallet/icon/${card.slug}`;

  const loyaltyClass = googleLoyaltyClass(content, { classId, logoUrl });
  const loyaltyObject = googleLoyaltyObject(content, { classId, objectId });

  if (settings.mode !== "live") {
    return { mode: "test", problems: settings.problems, loyaltyClass, loyaltyObject };
  }
  const url = await googleSaveUrl({
    serviceAccount: settings.serviceAccount,
    origins: [siteUrl],
    loyaltyClass,
    loyaltyObject,
  });
  return { mode: "live", url };
}
