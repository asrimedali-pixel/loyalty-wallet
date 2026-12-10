import "server-only";

import { trustedLogoUrl } from "@/lib/merchant/logo-url";
import { walletCardContent, type WalletCardData } from "../card-content";
import type { GoogleSettings } from "../settings";
import { GoogleWalletApi } from "./api";
import { googleIds, googleLoyaltyClass, googleLoyaltyObject } from "./objects";
import { googleSaveUrl } from "./save-link";

export type GoogleWalletResult =
  | { mode: "live"; url: string; objectId: string; createdThroughApi: boolean }
  | { mode: "test"; problems: string[]; loyaltyClass: object; loyaltyObject: object };

/** The business's design (class) and the customer's card (object), as Google wants them. */
export function googleCard(card: WalletCardData, options: { siteUrl: string; issuerId: string; testMode: boolean }) {
  const content = walletCardContent(card, { siteUrl: options.siteUrl, testMode: options.testMode });
  const { classId, objectId } = googleIds(options.issuerId, card.merchant_id, card.serial_number);
  // Google downloads the logo itself, so it must be a public https address.
  const logoUrl = trustedLogoUrl(card.logo_url) ?? `${options.siteUrl}/api/wallet/icon/${card.slug}`;
  return {
    classId,
    objectId,
    loyaltyClass: googleLoyaltyClass(content, { classId, logoUrl }),
    loyaltyObject: googleLoyaltyObject(content, { classId, objectId }),
  };
}

/**
 * Live mode: creates the card at Google (or brings it up to date), then
 * returns a short signed "Add to Google Wallet" link. If Google's API can't
 * be reached, falls back to a long link that carries the whole card, so the
 * customer can still add it.
 * Test mode: the card Google WOULD receive (nothing is sent to Google).
 */
export async function buildGoogleWallet(
  card: WalletCardData,
  options: { siteUrl: string; settings: GoogleSettings; api?: GoogleWalletApi },
): Promise<GoogleWalletResult> {
  const { settings, siteUrl } = options;
  const live = settings.mode === "live";
  const { classId, objectId, loyaltyClass, loyaltyObject } = googleCard(card, {
    siteUrl,
    issuerId: live ? settings.issuerId : "TEST_ISSUER",
    testMode: !live,
  });

  if (!live) return { mode: "test", problems: settings.problems, loyaltyClass, loyaltyObject };

  const api = options.api ?? new GoogleWalletApi(settings.serviceAccount);
  let createdThroughApi = false;
  try {
    // The design is created once; later design changes are sent by the card editor.
    await api.insertIfMissing("loyaltyClass", loyaltyClass);
    await api.upsert("loyaltyObject", loyaltyObject);
    createdThroughApi = true;
  } catch (error) {
    console.error("Google Wallet API unavailable, using a full save link instead:", error);
  }

  const url = await googleSaveUrl({
    serviceAccount: settings.serviceAccount,
    origins: [siteUrl],
    payload: createdThroughApi
      ? { loyaltyObjects: [{ id: objectId, classId }] }
      : { loyaltyClasses: [loyaltyClass], loyaltyObjects: [loyaltyObject] },
  });
  return { mode: "live", url, objectId, createdThroughApi };
}
