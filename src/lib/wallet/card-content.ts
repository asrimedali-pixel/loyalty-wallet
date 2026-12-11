import { createTranslator } from "next-intl";

import { cardColors, mixColors } from "@/lib/colors";
import { publicPageUrl } from "@/lib/env";
import { cardProgress, stampsLabel, type CardProgress } from "@/lib/loyalty/stamps";
import type { Database } from "@/lib/supabase/database.types";
import arMessages from "../../../messages/ar.json";
import frMessages from "../../../messages/fr.json";

/**
 * Everything a wallet card shows, in the customer's language, computed once
 * and shared by the Apple and the Google card. Keeping it in one place means
 * both wallets always say exactly the same thing.
 */

/** One card as the database returns it (get_my_card). */
export type WalletCardData = Database["public"]["Functions"]["get_my_card"]["Returns"][number];

export type WalletCardContent = ReturnType<typeof walletCardContent>;

/**
 * The latest campaign message as people should read it. The database may add
 * one invisible character (U+200B) at the end so that the same text sent
 * twice still counts as a change for iPhones (see the Phase 4 migration).
 */
export function visibleMessage(message: string | null | undefined): string | null {
  const text = message?.replace(/\u200B/g, "").trim();
  return text ? text : null;
}

/** First 8 characters of the serial, e.g. "0A1B-2C3D": short enough to read out or type. */
export function shortCardNumber(serial: string): string {
  const head = serial.slice(0, 8).toUpperCase();
  return `${head.slice(0, 4)}-${head.slice(4)}`;
}

export function walletCardContent(card: WalletCardData, options: { siteUrl: string; testMode: boolean }) {
  const language = card.customer_locale === "fr" ? "fr" : "ar";
  const t = createTranslator({
    locale: language === "fr" ? "fr-MA" : "ar-MA",
    messages: language === "fr" ? frMessages : arMessages,
    namespace: "Pass",
  });
  const { background, foreground } = cardColors(card.brand_color);
  const progress = cardProgress(card.stamps, card.stamps_required);

  return {
    language,
    testMode: options.testMode,
    serial: card.serial_number,
    cardNumber: shortCardNumber(card.serial_number),
    businessName: card.merchant_name,
    cardTitle: card.card_title,
    description: `${options.testMode ? "TEST · " : ""}${t("description", { business: card.merchant_name })}`,
    stamps: progress.filled,
    stampsRequired: progress.required,
    rewardReady: progress.rewardReady,
    colors: { background, foreground, label: mixColors(foreground, background, 0.25) },
    labels: {
      stamps: t("stamps"),
      progress: t("progressLabel"),
      reward: t("reward"),
      customer: t("customer"),
      rewardsReceived: t("rewardsReceived"),
      howItWorks: t("howItWorksLabel"),
      city: t("city"),
      phone: t("phone"),
      page: t("page"),
      news: t("news"),
      cardNumber: t("cardNumber"),
    },
    values: {
      stamps: stampsLabel(progress),
      progress: progressText(t, progress),
      reward: t("rewardRule", { count: progress.required, reward: card.reward_text }),
      customer: card.customer_name,
      rewardsReceived: String(card.rewards_redeemed),
      howItWorks: t("howItWorks"),
      city: card.city,
      phone: card.merchant_phone,
      page: publicPageUrl(options.siteUrl, card.slug, language),
      // Exactly as stored: the iPhone compares it with the previous card to
      // decide whether to show a notification.
      news: card.last_message || null,
      newsText: visibleMessage(card.last_message),
    },
    testNotice: options.testMode ? t("testCard") : null,
  };
}

/** "3 more stamps until your reward" / "Your reward is ready!" */
function progressText(
  t: ReturnType<typeof createTranslator<typeof arMessages, "Pass">>,
  progress: CardProgress,
): string {
  if (progress.rewardsAvailable > 1) return t("progressReadyMany", { count: progress.rewardsAvailable });
  if (progress.rewardReady) return t("progressReady");
  return t("progressRemaining", { count: progress.remaining });
}
