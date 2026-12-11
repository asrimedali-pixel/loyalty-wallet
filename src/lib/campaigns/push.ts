import "server-only";

import type { Database } from "@/lib/supabase/database.types";
import { failedUpdates, sendCampaignNotifications, type UpdateDeps, type UpdateReport } from "@/lib/wallet/updates";
import type { WalletSettings } from "@/lib/wallet/settings";

/**
 * Tells Apple and Google about one campaign send (its message is already on
 * the cards, written by the database). Used in two places:
 *  - right after the owner taps "send" (their own login),
 *  - by /api/cron/campaigns, which the database's scheduler calls every
 *    10 minutes for birthday/slow-day messages, planned offers and retries.
 * The database hands each send out once at a time ("claim"), so two calls
 * never push the same send together; a send left half-done is handed out
 * again 10 minutes later (3 tries at most).
 */

/** One card to notify, with the message (claim_campaign_push in the database). */
export type CampaignCard = Database["public"]["Functions"]["claim_campaign_push"]["Returns"][number];

export type CampaignPushStore = {
  /** Takes the job; returns the cards in a wallet ([] = nothing to do). */
  claim(sendId: string): Promise<CampaignCard[]>;
  /** Marks the send as done. */
  finish(sendId: string, result: { failed: number; deadTokens: string[] }): Promise<void>;
};

export type PushDeps = Pick<UpdateDeps, "settings" | "siteUrl" | "pushApple" | "googleApi">;

export type PushSummary = { sendId: string; cards: number; failed: number; report: UpdateReport };

/** Can this server tell any wallet? (Test mode: no. Leave the job to a server that can.) */
export function canNotifyWallets(settings: WalletSettings): boolean {
  return settings.apple.mode === "live" || settings.google.mode === "live";
}

/** Pushes already-claimed cards, then marks the send as done. */
export async function notifyClaimedCards(
  sendId: string,
  cards: CampaignCard[],
  store: CampaignPushStore,
  deps: PushDeps,
): Promise<PushSummary> {
  const deadTokens: string[] = [];
  const report = await sendCampaignNotifications(
    cards,
    { sendId, text: cards[0].send_message },
    {
      ...deps,
      forgetPushTokens: async (tokens) => {
        deadTokens.push(...tokens);
      },
    },
  );
  const failed = failedUpdates(report);
  await store.finish(sendId, { failed, deadTokens });
  return { sendId, cards: cards.length, failed, report };
}

/** Claims one send and tells its wallets. null = nothing to do. */
export async function pushCampaignSend(
  sendId: string,
  store: CampaignPushStore,
  deps: PushDeps,
): Promise<PushSummary | null> {
  const cards = await store.claim(sendId);
  if (cards.length === 0) return null;
  return notifyClaimedCards(sendId, cards, store, deps);
}

/** Every send in the list, one after the other. A failure on one doesn't stop the rest. */
export async function pushCampaignSends(
  sendIds: string[],
  store: CampaignPushStore,
  deps: PushDeps,
): Promise<{ pushed: PushSummary[]; errors: number }> {
  const pushed: PushSummary[] = [];
  let errors = 0;
  for (const sendId of sendIds) {
    try {
      const summary = await pushCampaignSend(sendId, store, deps);
      if (summary) pushed.push(summary);
    } catch (error) {
      errors += 1;
      console.error(`Campaign send ${sendId}: wallets not told (will retry):`, error);
    }
  }
  return { pushed, errors };
}

/** "Bearer abc…" -> "abc…" (the scheduler's secret, made by the database). */
export function schedulerSecret(header: string | null): string | null {
  const match = /^Bearer ([A-Za-z0-9_-]{32,128})$/.exec(header?.trim() ?? "");
  return match ? match[1] : null;
}
