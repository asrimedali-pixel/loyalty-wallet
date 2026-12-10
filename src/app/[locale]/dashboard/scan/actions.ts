"use server";

import { z } from "zod";

import { getMyMerchantContext } from "@/lib/data/merchant";
import { parseCardQuery } from "@/lib/loyalty/card-query";
import { isValidStampCount } from "@/lib/loyalty/stamps";
import { createClient } from "@/lib/supabase/server";
import { shortCardNumber } from "@/lib/wallet/card-content";
import { scheduleCardUpdates } from "@/lib/wallet/notify";

/**
 * What the counter screen asks the server. Every change goes through a
 * database function that checks the person belongs to the business, locks
 * the card, and ignores a repeated request (same requestId) so a double tap
 * or a retry never adds stamps twice.
 */

export type FoundCard = {
  passId: string;
  cardNumber: string;
  customerName: string;
  phoneEnd: string;
  stamps: number;
  stampsRequired: number;
  rewardText: string;
  rewardsRedeemed: number;
  memberSince: string;
  lastVisitAt: string | null;
  businessActive: boolean;
};

export type CounterError =
  | "invalid"
  | "notFound"
  | "ambiguous"
  | "notActive"
  | "notEnough"
  | "tooLate"
  | "notLoggedIn"
  | "generic";

export type LookupResult = { ok: true; card: FoundCard } | { ok: false; error: CounterError };
export type CardChange =
  | { ok: true; stamps: number; stampsRequired: number; visitId?: string }
  | { ok: false; error: CounterError; stamps?: number };

const uuid = z.uuid();

/** Finds a card from the QR code, the card number or the customer's phone. */
export async function lookupCard(text: string): Promise<LookupResult> {
  const query = parseCardQuery(String(text).slice(0, 100));
  if (!query) return { ok: false, error: "invalid" };
  if (!(await getMyMerchantContext())) return { ok: false, error: "notLoggedIn" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("find_card", {
    p_serial: query.kind === "serial" ? query.serial : undefined,
    p_card_number: query.kind === "cardNumber" ? query.cardNumber : undefined,
    p_phone: query.kind === "phone" ? query.phone : undefined,
  });
  if (error) {
    console.error("Card lookup failed:", error.message);
    return { ok: false, error: "generic" };
  }
  if (data.length === 0) return { ok: false, error: "notFound" };
  if (data.length > 1) return { ok: false, error: "ambiguous" };

  const row = data[0];
  return {
    ok: true,
    card: {
      passId: row.pass_id,
      cardNumber: shortCardNumber(row.serial_number),
      customerName: row.customer_name,
      phoneEnd: row.phone_end,
      stamps: row.stamps,
      stampsRequired: row.stamps_required,
      rewardText: row.reward_text,
      rewardsRedeemed: row.rewards_redeemed,
      memberSince: row.member_since,
      lastVisitAt: row.last_visit_at,
      businessActive: row.business_active,
    },
  };
}

/** Adds 1 to 10 stamps (one visit). */
export async function addStamps(passId: string, count: number, requestId: string): Promise<CardChange> {
  if (!uuid.safeParse(passId).success || !uuid.safeParse(requestId).success || !isValidStampCount(count)) {
    return { ok: false, error: "invalid" };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("add_stamps", {
    p_pass_id: passId,
    p_count: count,
    p_request_id: requestId,
  });
  const row = data?.[0];
  if (error || !row) return failed("Add stamps", error?.message);

  if (row.result === "added" || row.result === "duplicate") {
    if (row.result === "added") await scheduleCardUpdates(supabase, passId);
    return { ok: true, stamps: row.stamps!, stampsRequired: row.stamps_required!, visitId: row.visit_id! };
  }
  return { ok: false, error: row.result === "not_active" ? "notActive" : "notFound" };
}

/** Gives the reward: uses one full card of stamps; extra stamps are kept. */
export async function redeemReward(passId: string, requestId: string): Promise<CardChange> {
  if (!uuid.safeParse(passId).success || !uuid.safeParse(requestId).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("redeem_reward", { p_pass_id: passId, p_request_id: requestId });
  const row = data?.[0];
  if (error || !row) return failed("Redeem reward", error?.message);

  if (row.result === "redeemed" || row.result === "duplicate") {
    if (row.result === "redeemed") await scheduleCardUpdates(supabase, passId);
    return { ok: true, stamps: row.stamps!, stampsRequired: row.stamps_required! };
  }
  if (row.result === "not_enough") return { ok: false, error: "notEnough", stamps: row.stamps ?? undefined };
  return { ok: false, error: row.result === "not_active" ? "notActive" : "notFound" };
}

/** Takes back the stamps of a visit added by mistake (within 10 minutes). */
export async function undoVisit(passId: string, visitId: string): Promise<CardChange> {
  if (!uuid.safeParse(passId).success || !uuid.safeParse(visitId).success) return { ok: false, error: "invalid" };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("undo_visit", { p_visit_id: visitId });
  const row = data?.[0];
  if (error || !row) return failed("Undo visit", error?.message);

  if (row.result === "undone") {
    await scheduleCardUpdates(supabase, passId);
    return { ok: true, stamps: row.stamps!, stampsRequired: row.stamps_required! };
  }
  return { ok: false, error: row.result === "too_late" ? "tooLate" : "notFound" };
}

function failed(what: string, message = "no answer"): CardChange {
  console.error(`${what} failed:`, message);
  return { ok: false, error: "generic" };
}
