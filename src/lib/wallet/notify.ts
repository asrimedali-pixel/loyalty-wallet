import "server-only";

import { after } from "next/server";

import { getSiteUrl } from "@/lib/env";
import type { createClient } from "@/lib/supabase/server";
import { getWalletSettings } from "./settings";
import { sendCardUpdates } from "./updates";

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Schedules wallet card updates to run right AFTER the answer is sent, so the
 * staff member never waits for Apple or Google.
 *   passId = one card (after a stamp, a reward, an undo)
 *   passId = null: every card of the owner's business (after a design change)
 * Uses the logged-in person's own database session: the database decides
 * which cards they may update.
 */
export async function scheduleCardUpdates(
  supabase: SupabaseServerClient,
  passId: string | null,
  options: { designChanged?: boolean } = {},
): Promise<void> {
  const settings = getWalletSettings();
  if (settings.apple.mode !== "live" && settings.google.mode !== "live") return;

  const { data: cards, error } = await supabase.rpc(
    "wallet_cards_to_update",
    passId ? { p_pass_id: passId } : {},
  );
  if (error) {
    console.error("Could not list wallet cards to update:", error.message);
    return;
  }
  if (cards.length === 0) return;

  const siteUrl = getSiteUrl();
  after(async () => {
    const report = await sendCardUpdates(
      cards,
      {
        settings,
        siteUrl,
        forgetPushTokens: async (tokens) => {
          const { error: forgetError } = await supabase.rpc("forget_apple_push_tokens", { p_tokens: tokens });
          if (forgetError) throw new Error(forgetError.message);
        },
      },
      options,
    );
    console.info(`Wallet updates for ${cards.length} card(s):`, JSON.stringify(report));
  });
}
