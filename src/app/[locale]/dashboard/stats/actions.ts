"use server";

import { refresh } from "next/cache";

import { getMyMerchantContext } from "@/lib/data/merchant";
import { createClient } from "@/lib/supabase/server";
import { averageTicketSchema } from "@/lib/validation/billing";
import { toFieldErrors, type FieldErrors } from "@/lib/validation/merchant";

export type TicketResult = { ok: true } | { ok: false; fieldErrors?: FieldErrors; error?: "notOwner" | "generic" };

/** Saves the average ticket (DH) used by the "extra revenue" card. Owner only. */
export async function saveAverageTicket(input: { averageTicket: string }): Promise<TicketResult> {
  const parsed = averageTicketSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };

  const context = await getMyMerchantContext();
  if (context?.role !== "owner" || !context.access.active) return { ok: false, error: "notOwner" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("merchants")
    .update({ average_ticket_mad: parsed.data.averageTicket })
    .eq("id", context.merchant.id);
  if (error) {
    console.error("Average ticket update failed:", error.message);
    return { ok: false, error: "generic" };
  }
  refresh();
  return { ok: true };
}
