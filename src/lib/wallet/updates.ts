import "server-only";

import { sendPassUpdates } from "./apple/push";
import type { WalletCardData } from "./card-content";
import { GoogleWalletApi } from "./google/api";
import { googleCard } from "./google/build-link";
import { googleCampaignMessage } from "./google/objects";
import type { WalletSettings } from "./settings";

/**
 * After a stamp, a reward or a design change: tells the wallets that cards
 * changed.
 *  - Apple: a push to each iPhone that holds the card; the iPhone then
 *    downloads the new card from our web service (/api/passkit).
 *  - Google: we send the new card content directly (and the new design when
 *    it changed).
 * Never throws: a wallet problem must not undo or block a stamp. Problems are
 * logged and counted in the report.
 */

/** One card to refresh (from the wallet_cards_to_update database function). */
export type CardToUpdate = WalletCardData & {
  pass_id: string;
  push_tokens: string[];
  google_object_id: string | null;
};

export type UpdateReport = {
  apple: { sent: number; removed: number; failed: number } | "off";
  google: { updated: number; missing: number; failed: number; designUpdated: boolean } | "off";
};

export type UpdateDeps = {
  settings: WalletSettings;
  siteUrl: string;
  /** Removes iPhones that Apple says are gone. */
  forgetPushTokens: (tokens: string[]) => Promise<void>;
  /** Replaceable in tests. */
  pushApple?: typeof sendPassUpdates;
  googleApi?: GoogleWalletApi;
};

const GOOGLE_PARALLEL = 5;

export async function sendCardUpdates(
  cards: CardToUpdate[],
  deps: UpdateDeps,
  options: { designChanged?: boolean } = {},
): Promise<UpdateReport> {
  const [apple, google] = await Promise.all([
    updateApple(cards, deps),
    updateGoogle(cards, deps, options.designChanged ?? false),
  ]);
  return { apple, google };
}

async function updateApple(cards: CardToUpdate[], deps: UpdateDeps): Promise<UpdateReport["apple"]> {
  const { apple } = deps.settings;
  if (apple.mode !== "live") return "off";
  const tokens = cards.flatMap((card) => card.push_tokens);
  if (tokens.length === 0) return { sent: 0, removed: 0, failed: 0 };

  try {
    const push = deps.pushApple ?? sendPassUpdates;
    const report = await push(tokens, { passTypeId: apple.passTypeId, certificates: apple.certificates });
    if (report.invalidTokens.length > 0) {
      await deps.forgetPushTokens(report.invalidTokens).catch((error: unknown) => {
        console.error("Could not remove old iPhone registrations:", error);
      });
    }
    return { sent: report.sent, removed: report.invalidTokens.length, failed: report.failed };
  } catch (error) {
    console.error("Apple Wallet update failed:", error);
    return { sent: 0, removed: 0, failed: tokens.length };
  }
}

async function updateGoogle(
  cards: CardToUpdate[],
  deps: UpdateDeps,
  designChanged: boolean,
): Promise<UpdateReport["google"]> {
  const { google } = deps.settings;
  if (google.mode !== "live") return "off";
  const inGoogle = cards.filter((card) => card.google_object_id);
  const report = { updated: 0, missing: 0, failed: 0, designUpdated: false };
  if (inGoogle.length === 0) return report;

  const api = deps.googleApi ?? new GoogleWalletApi(google.serviceAccount);
  const build = (card: CardToUpdate) =>
    googleCard(card, { siteUrl: deps.siteUrl, issuerId: google.issuerId, testMode: false });

  if (designChanged) {
    try {
      report.designUpdated = (await api.patch("loyaltyClass", build(inGoogle[0]).loyaltyClass)) === "updated";
    } catch (error) {
      console.error("Google Wallet design update failed:", error);
    }
  }

  for (let start = 0; start < inGoogle.length; start += GOOGLE_PARALLEL) {
    await Promise.all(
      inGoogle.slice(start, start + GOOGLE_PARALLEL).map(async (card) => {
        try {
          const object = { ...build(card).loyaltyObject, id: card.google_object_id! };
          const outcome = await api.patch("loyaltyObject", object);
          report[outcome === "updated" ? "updated" : "missing"] += 1;
        } catch (error) {
          console.error("Google Wallet card update failed:", error);
          report.failed += 1;
        }
      }),
    );
  }
  return report;
}

/** A campaign message that was just written on the cards (see the Phase 4 migration). */
export type CampaignMessage = { sendId: string; text: string };

/**
 * After a campaign: makes the message appear on the lock screen.
 *  - Apple: the same push as after a stamp. The iPhone downloads the card,
 *    sees the new message in the "news" field and shows it as a notification.
 *  - Google: the message is added to each card with "notify".
 * Never throws; problems are counted in the report.
 */
export async function sendCampaignNotifications(
  cards: CardToUpdate[],
  message: CampaignMessage,
  deps: UpdateDeps & { now?: Date },
): Promise<UpdateReport> {
  const [apple, google] = await Promise.all([updateApple(cards, deps), notifyGoogle(cards, message, deps)]);
  return { apple, google };
}

async function notifyGoogle(
  cards: CardToUpdate[],
  message: CampaignMessage,
  deps: UpdateDeps & { now?: Date },
): Promise<UpdateReport["google"]> {
  const { google } = deps.settings;
  if (google.mode !== "live") return "off";
  const inGoogle = cards.filter((card) => card.google_object_id);
  const report = { updated: 0, missing: 0, failed: 0, designUpdated: false };
  if (inGoogle.length === 0) return report;

  const api = deps.googleApi ?? new GoogleWalletApi(google.serviceAccount);
  const now = deps.now ?? new Date();
  for (let start = 0; start < inGoogle.length; start += GOOGLE_PARALLEL) {
    await Promise.all(
      inGoogle.slice(start, start + GOOGLE_PARALLEL).map(async (card) => {
        try {
          const body = googleCampaignMessage(
            { sendId: message.sendId, text: message.text, businessName: card.merchant_name },
            now,
          );
          const outcome = await api.addMessage(card.google_object_id!, body);
          report[outcome === "added" ? "updated" : "missing"] += 1;
        } catch (error) {
          console.error("Google Wallet message failed:", error);
          report.failed += 1;
        }
      }),
    );
  }
  return report;
}

/** How many wallet updates failed (to show in the campaign history). */
export function failedUpdates(report: UpdateReport): number {
  return (report.apple === "off" ? 0 : report.apple.failed) + (report.google === "off" ? 0 : report.google.failed);
}
