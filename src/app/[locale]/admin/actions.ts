"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";

import { isPlatformAdmin } from "@/lib/data/merchant";
import { publicCardTag } from "@/lib/data/public-card";
import { createClient } from "@/lib/supabase/server";
import { adminPaymentSchema, type AdminPaymentInput } from "@/lib/validation/billing";
import { toFieldErrors, type FieldErrors } from "@/lib/validation/merchant";

export type AdminError = "notAdmin" | "notFound" | "generic";
export type AdminResult =
  | { ok: true; duplicate?: boolean }
  | { ok: false; fieldErrors?: FieldErrors; error?: AdminError };

const statusSchema = z.object({ merchantId: z.uuid(), status: z.enum(["active", "suspended"]) });

/**
 * Super admin only (the database checks it too). After a change, the
 * business's public page is refreshed: it stops or starts taking customers.
 */
export async function setMerchantStatus(merchantId: string, status: "active" | "suspended"): Promise<AdminResult> {
  const parsed = statusSchema.safeParse({ merchantId, status });
  if (!parsed.success) return { ok: false, error: "generic" };
  if (!(await isPlatformAdmin())) return { ok: false, error: "notAdmin" };

  const supabase = await createClient();
  const { data: slug, error } = await supabase.rpc("admin_set_status", {
    p_merchant_id: parsed.data.merchantId,
    p_status: parsed.data.status,
  });
  if (error) {
    console.error("Status change failed:", error.message);
    return { ok: false, error: error.code === "42501" ? "notAdmin" : "generic" };
  }
  if (!slug) return { ok: false, error: "notFound" };
  updateTag(publicCardTag(slug));
  refresh();
  return { ok: true };
}

/** Records a payment received by hand and moves the paid-until date. */
export async function recordPayment(input: AdminPaymentInput): Promise<AdminResult> {
  const parsed = adminPaymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error) };
  if (!(await isPlatformAdmin())) return { ok: false, error: "notAdmin" };
  const payment = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_record_payment", {
    p_merchant_id: payment.merchantId,
    p_amount: payment.amount,
    p_paid_on: payment.paidOn,
    p_paid_until: payment.paidUntil,
    p_method: payment.method,
    p_plan: payment.plan,
    p_request_id: payment.requestId,
    p_reference: payment.reference ?? null,
    p_note: payment.note ?? null,
  });
  if (error) {
    console.error("Payment failed:", error.message);
    if (error.code === "42501") return { ok: false, error: "notAdmin" };
    // The database's own date/amount rules (e.g. paid-until more than 3 years away).
    if (error.code === "22023") return { ok: false, fieldErrors: { paidUntil: "paymentRefused" } };
    return { ok: false, error: "generic" };
  }
  const row = data[0];
  if (!row || row.result === "not_found" || !row.slug) return { ok: false, error: "notFound" };
  updateTag(publicCardTag(row.slug));
  refresh();
  return { ok: true, duplicate: row.result === "duplicate" };
}
