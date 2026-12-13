import { z } from "zod";

import { toLatinDigits } from "./phone";

/**
 * Rules for money and billing forms: the owner's average ticket (Phase 5) and
 * the super admin's manual payment (Phase 6). They match the database's rules
 * (Phase 5-6 migration). Error messages are keys from the "Validation" section.
 */

export const MAX_AVERAGE_TICKET = 100_000;
export const MAX_PAYMENT = 1_000_000;
/** The two offers (prices: src/config/pricing.ts). Same list as the database's plan_code. */
export const PLANS = ["monthly", "yearly"] as const;
export const MANUAL_METHODS = ["cash", "bank_transfer"] as const;

/** "45", "45,50", "٤٥" or 45 -> 45.5; anything else -> NaN. Empty -> null. */
export function parseAmount(value: unknown): number | null {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return Number.NaN;
  const text = toLatinDigits(value).replace(/[\s ]|DH|MAD|درهم/gi, "").replace(",", ".");
  if (text === "") return null;
  return /^\d+(\.\d{1,2})?$/.test(text) ? Number(text) : Number.NaN;
}

/** Average ticket in DH; empty means "not set". */
export const averageTicketSchema = z.object({
  averageTicket: z.preprocess(
    parseAmount,
    z
      .number({ error: "amountInvalid" })
      .positive("amountInvalid")
      .max(MAX_AVERAGE_TICKET, "amountInvalid")
      .nullable(),
  ),
});

/** "2026-12-24": a real calendar day. */
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "dateRequired")
  .refine((value) => {
    const date = new Date(`${value}T12:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "dateRequired");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "textTooLong")
    .optional()
    .transform((value) => value || undefined);

export const adminPaymentSchema = z
  .object({
    merchantId: z.uuid(),
    requestId: z.uuid(),
    amount: z.preprocess(
      parseAmount,
      z.number({ error: "amountInvalid" }).min(0, "amountInvalid").max(MAX_PAYMENT, "amountInvalid"),
    ),
    paidOn: day,
    paidUntil: day,
    method: z.enum(MANUAL_METHODS),
    plan: z.enum(PLANS),
    reference: optionalText(100),
    note: optionalText(300),
  })
  .refine((payment) => payment.paidUntil >= payment.paidOn, { path: ["paidUntil"], error: "paidUntilBeforePaidOn" });

export type AdminPaymentInput = z.input<typeof adminPaymentSchema>;

/**
 * The paid-until date the payment form suggests: N months after the current
 * paid-until date, or after today if it has already ended.
 * Month ends stay month ends: 31 January + 1 month = 28 (or 29) February.
 */
export function suggestPaidUntil(currentPaidUntil: string, today: string, months = 1): string {
  const start = currentPaidUntil > today ? currentPaidUntil : today;
  const [year, month, dayOfMonth] = start.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(dayOfMonth, lastDay))).toISOString().slice(0, 10);
}
