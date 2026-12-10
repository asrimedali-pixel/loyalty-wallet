"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { scheduleCampaignPush } from "@/lib/campaigns/stores";
import { getMyMerchantContext } from "@/lib/data/merchant";
import { createClient } from "@/lib/supabase/server";
import {
  birthdaySchema,
  campaignTitle,
  offerNowSchema,
  scheduleOfferSchema,
  slowDaySchema,
  type BirthdayInput,
  type ScheduleOfferInput,
  type SlowDayInput,
} from "@/lib/validation/campaign";
import { toFieldErrors, type FieldErrors } from "@/lib/validation/merchant";

/**
 * The owner's campaign buttons. The database does the real work and checks
 * every rule again (owner only, paid-up business, limits, hours).
 */

export type CampaignError =
  | "notOwner"
  | "notActive"
  | "dailyLimit"
  | "noCustomers"
  | "inPast"
  | "tooFar"
  | "tooManyScheduled"
  | "tooManySlowDays"
  | "generic";

export type CampaignResult =
  | { ok: true; recipients?: number; walletCards?: number; scheduledAt?: string }
  | { ok: false; fieldErrors?: FieldErrors; error?: CampaignError };

const uuid = z.uuid();

async function ownerContext() {
  const context = await getMyMerchantContext();
  return context?.role === "owner" ? context : null;
}

function failure(error: CampaignError): CampaignResult {
  return { ok: false, error };
}

/** Sends an offer to every customer now (once per tap: requestId). */
export async function sendOffer(input: { message: string; requestId: string }): Promise<CampaignResult> {
  const parsed = offerNowSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  if (!uuid.safeParse(input.requestId).success) return failure("generic");
  if (!(await ownerContext())) return failure("notOwner");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("send_offer_now", {
    p_message: parsed.data.message,
    p_request_id: input.requestId,
  });
  const row = data?.[0];
  if (error || !row) {
    console.error("Send offer failed:", error?.message ?? "no answer");
    return failure("generic");
  }

  switch (row.result) {
    case "sent":
    case "duplicate":
      if (row.result === "sent" && row.send_id) await scheduleCampaignPush(supabase, row.send_id);
      refresh();
      return { ok: true, recipients: row.recipients ?? 0, walletCards: row.wallet_cards ?? 0 };
    case "not_active":
      return failure("notActive");
    case "daily_limit":
      return failure("dailyLimit");
    case "no_customers":
      return failure("noCustomers");
    default:
      return failure("notOwner");
  }
}

/** Plans an offer for a day and hour (the business's time). */
export async function scheduleOffer(input: ScheduleOfferInput & { requestId: string }): Promise<CampaignResult> {
  const parsed = scheduleOfferSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  if (!uuid.safeParse(input.requestId).success) return failure("generic");
  if (!(await ownerContext())) return failure("notOwner");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("schedule_offer", {
    p_message: parsed.data.message,
    p_date: parsed.data.date,
    p_hour: parsed.data.hour,
    p_request_id: input.requestId,
  });
  const row = data?.[0];
  if (error || !row) {
    console.error("Schedule offer failed:", error?.message ?? "no answer");
    return failure("generic");
  }

  switch (row.result) {
    case "scheduled":
    case "duplicate":
      refresh();
      return { ok: true, scheduledAt: row.scheduled_at ?? undefined };
    case "in_past":
      return { ok: false, fieldErrors: { date: "dateInPast" } };
    case "too_far":
      return { ok: false, fieldErrors: { date: "dateTooFar" } };
    case "too_many":
      return failure("tooManyScheduled");
    case "not_active":
      return failure("notActive");
    default:
      return failure("notOwner");
  }
}

/** Cancels a planned offer that has not gone out yet. */
export async function cancelOffer(campaignId: string): Promise<CampaignResult> {
  if (!uuid.safeParse(campaignId).success) return failure("generic");
  const context = await ownerContext();
  if (!context) return failure("notOwner");

  const supabase = await createClient();
  const { error } = await supabase
    .from("campaigns")
    .update({ status: "cancelled" })
    .eq("id", campaignId)
    .eq("merchant_id", context.merchant.id)
    .eq("type", "manual")
    .eq("status", "scheduled");
  if (error) {
    console.error("Cancel offer failed:", error.message);
    return failure("generic");
  }
  refresh();
  return { ok: true };
}

/** Creates or changes the birthday message (one per business). */
export async function saveBirthday(input: BirthdayInput): Promise<CampaignResult> {
  const parsed = birthdaySchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  const context = await ownerContext();
  if (!context) return failure("notOwner");
  const { message, hour, active } = parsed.data;
  const values = {
    title: campaignTitle(message),
    message,
    send_hour: hour,
    status: active ? ("active" as const) : ("paused" as const),
  };

  const supabase = await createClient();
  const { data: existing, error: readError } = await supabase
    .from("campaigns")
    .select("id")
    .eq("merchant_id", context.merchant.id)
    .eq("type", "birthday")
    .maybeSingle();
  if (readError) {
    console.error("Birthday message read failed:", readError.message);
    return failure("generic");
  }

  const { error } = existing
    ? await supabase.from("campaigns").update(values).eq("id", existing.id).eq("merchant_id", context.merchant.id)
    : await supabase.from("campaigns").insert({ ...values, merchant_id: context.merchant.id, type: "birthday" });
  if (error) {
    console.error("Birthday message save failed:", error.message);
    return failure("generic");
  }
  refresh();
  return { ok: true };
}

/** Adds a slow-day message (no id) or changes one (with its id). */
export async function saveSlowDay(input: SlowDayInput & { id?: string }): Promise<CampaignResult> {
  const parsed = slowDaySchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  if (input.id !== undefined && !uuid.safeParse(input.id).success) return failure("generic");
  const context = await ownerContext();
  if (!context) return failure("notOwner");
  const { message, hour, weekdays, active } = parsed.data;
  const values = {
    title: campaignTitle(message),
    message,
    send_hour: hour,
    weekdays,
    status: active ? ("active" as const) : ("paused" as const),
  };

  const supabase = await createClient();
  const { error } = input.id
    ? await supabase
        .from("campaigns")
        .update(values)
        .eq("id", input.id)
        .eq("merchant_id", context.merchant.id)
        .eq("type", "slow_day")
    : await supabase.from("campaigns").insert({ ...values, merchant_id: context.merchant.id, type: "slow_day" });
  if (error) {
    if (error.code === "54000") return failure("tooManySlowDays");
    console.error("Slow-day message save failed:", error.message);
    return failure("generic");
  }
  refresh();
  return { ok: true };
}

/** Turns a birthday or slow-day message on or off. */
export async function setAutomaticActive(campaignId: string, active: boolean): Promise<CampaignResult> {
  if (!uuid.safeParse(campaignId).success || typeof active !== "boolean") return failure("generic");
  const context = await ownerContext();
  if (!context) return failure("notOwner");

  const supabase = await createClient();
  const { error } = await supabase
    .from("campaigns")
    .update({ status: active ? "active" : "paused" })
    .eq("id", campaignId)
    .eq("merchant_id", context.merchant.id)
    .in("type", ["birthday", "slow_day"]);
  if (error) {
    console.error("Turning a message on/off failed:", error.message);
    return failure("generic");
  }
  refresh();
  return { ok: true };
}

/** Deletes a slow-day message. Its past sends stay in the history. */
export async function deleteSlowDay(campaignId: string): Promise<CampaignResult> {
  if (!uuid.safeParse(campaignId).success) return failure("generic");
  const context = await ownerContext();
  if (!context) return failure("notOwner");

  const supabase = await createClient();
  const { error } = await supabase
    .from("campaigns")
    .delete()
    .eq("id", campaignId)
    .eq("merchant_id", context.merchant.id)
    .eq("type", "slow_day");
  if (error) {
    console.error("Slow-day message delete failed:", error.message);
    return failure("generic");
  }
  refresh();
  return { ok: true };
}
