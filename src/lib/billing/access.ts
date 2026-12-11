import type { Tables } from "@/lib/supabase/database.types";

/**
 * Can a business use its dashboard right now? Same rule as the database
 * (private.is_active): not suspended, and paid (or in its trial) until today
 * included, on the business's own clock.
 */

/** Warn the owner this many days before the paid-until date. */
export const ENDING_SOON_DAYS = 5;

export type AccessReason = "ok" | "expired" | "suspended";

export type MerchantAccess = {
  active: boolean;
  reason: AccessReason;
  /** "2026-12-24": today in the business's timezone. */
  today: string;
  /** Days from today to the paid-until date (0 = last day, negative = ended). */
  daysLeft: number;
  /** Active, but the paid-until date is close. */
  endingSoon: boolean;
};

/** "2026-12-24" for a moment, in a timezone. */
export function localDay(timeZone: string, moment: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    moment,
  );
}

/** Whole days from one "YYYY-MM-DD" to another. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

export function merchantAccess(
  merchant: Pick<Tables<"merchants">, "status" | "paid_until" | "timezone">,
  now: Date = new Date(),
): MerchantAccess {
  const today = localDay(merchant.timezone, now);
  const daysLeft = daysBetween(today, merchant.paid_until);
  const reason: AccessReason = merchant.status !== "active" ? "suspended" : daysLeft < 0 ? "expired" : "ok";
  return {
    active: reason === "ok",
    reason,
    today,
    daysLeft,
    endingSoon: reason === "ok" && daysLeft < ENDING_SOON_DAYS,
  };
}
