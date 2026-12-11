import { after } from "next/server";

import { pushCampaignSends, canNotifyWallets, schedulerSecret } from "@/lib/campaigns/push";
import { schedulerStore, SchedulerUnauthorized } from "@/lib/campaigns/stores";
import { getSiteUrl } from "@/lib/env";
import { getWalletSettings } from "@/lib/wallet/settings";

/**
 * Called by the database's scheduler (pg_cron + pg_net, every 10 minutes)
 * when campaign messages were written on cards and Apple/Google still need
 * to be told. The request carries the scheduler's secret, which the database
 * checks itself: this address can do nothing without it.
 * Answers at once, then pushes after answering.
 */
export const maxDuration = 300;

function answer(status: number, body: object) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const secret = schedulerSecret(request.headers.get("authorization"));
  if (!secret) return answer(401, { error: "unauthorized" });

  const store = schedulerStore(secret);
  let sendIds: string[];
  try {
    sendIds = await store.due();
  } catch (error) {
    if (error instanceof SchedulerUnauthorized) return answer(401, { error: "unauthorized" });
    console.error(error);
    return answer(500, { error: "database" });
  }

  const settings = getWalletSettings();
  // Without wallet keys there is nobody to tell: leave the sends waiting
  // (they close by themselves after a day).
  if (!canNotifyWallets(settings)) return answer(200, { sends: sendIds.length, wallets: "test mode" });
  if (sendIds.length === 0) return answer(200, { sends: 0 });

  const siteUrl = getSiteUrl();
  after(async () => {
    const { pushed, errors } = await pushCampaignSends(sendIds, store, { settings, siteUrl });
    console.info(
      `Scheduled campaigns: ${pushed.length} send(s) pushed, ${errors} error(s):`,
      JSON.stringify(pushed.map(({ sendId, cards, failed }) => ({ sendId, cards, failed }))),
    );
  });
  return answer(202, { sends: sendIds.length });
}
