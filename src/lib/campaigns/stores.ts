import "server-only";

import { after } from "next/server";

import { getSiteUrl } from "@/lib/env";
import type { createClient } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import { getWalletSettings } from "@/lib/wallet/settings";
import { canNotifyWallets, notifyClaimedCards, type CampaignPushStore } from "./push";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;
type SupabaseClient = SupabaseServerClient | ReturnType<typeof createPublicClient>;

/** The database calls for one caller: the owner (secret = null) or the scheduler (its secret). */
function databaseStore(supabase: SupabaseClient, secret: string | null): CampaignPushStore {
  return {
    async claim(sendId) {
      const { data, error } = await supabase.rpc("claim_campaign_push", { p_send_id: sendId, p_secret: secret });
      if (error) throw new Error(`Could not take campaign send ${sendId}: ${error.message}`);
      return data;
    },
    async finish(sendId, { failed, deadTokens }) {
      const { error } = await supabase.rpc("finish_campaign_push", {
        p_send_id: sendId,
        p_failed: failed,
        p_dead_tokens: deadTokens,
        p_secret: secret,
      });
      if (error) throw new Error(`Could not close campaign send ${sendId}: ${error.message}`);
    },
  };
}

/** For the scheduler's call (no login): every database call carries its secret. */
export function schedulerStore(secret: string) {
  const supabase = createPublicClient();
  return {
    ...databaseStore(supabase, secret),
    /** Sends whose wallets still need telling. Throws "unauthorized" for a wrong secret. */
    async due(): Promise<string[]> {
      const { data, error } = await supabase.rpc("campaign_pushes_due", { p_secret: secret });
      if (error?.code === "28000") throw new SchedulerUnauthorized();
      if (error) throw new Error(`Could not list campaign sends: ${error.message}`);
      return data;
    },
  };
}

export class SchedulerUnauthorized extends Error {
  constructor() {
    super("Wrong scheduler secret");
    this.name = "SchedulerUnauthorized";
  }
}

/**
 * Right after the owner sends an offer: takes the job now, and tells the
 * wallets right AFTER the answer is sent, so the owner never waits for Apple
 * or Google. On a server without wallet keys (test mode) it does nothing:
 * the scheduler's call to the live website will do it.
 */
export async function scheduleCampaignPush(supabase: SupabaseServerClient, sendId: string): Promise<void> {
  const settings = getWalletSettings();
  if (!canNotifyWallets(settings)) return;

  const store = databaseStore(supabase, null);
  let cards;
  try {
    cards = await store.claim(sendId);
  } catch (error) {
    console.error(error);
    return;
  }
  if (cards.length === 0) return;

  const siteUrl = getSiteUrl();
  after(async () => {
    try {
      const summary = await notifyClaimedCards(sendId, cards, store, { settings, siteUrl });
      console.info(`Campaign ${sendId}: ${summary.cards} card(s) in a wallet:`, JSON.stringify(summary.report));
    } catch (error) {
      console.error(`Campaign ${sendId}: wallets not told (the scheduler will retry):`, error);
    }
  });
}
