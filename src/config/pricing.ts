/*
 * ─── PRICES AND FREE TRIAL: change them here, nowhere else ──────────────────
 *
 * Two offers, in dirhams (DH):
 *   monthly  price for 1 month
 *   yearly   price for 12 months; "fullPrice" is the crossed-out price shown
 *            next to it, and the "-50%" badge is worked out from the two
 *
 * Used by the home page, the onboarding (the owner picks an offer) and the
 * admin panel (the amount already filled in when you record a payment).
 * The offer names and the lines under the prices are text: they live in
 * messages/ar.json and messages/fr.json under "Plans" and "Landing" → "pricing".
 *
 * Payments are recorded by hand in /admin. There is no online payment yet.
 */

import type { PLANS } from "@/lib/validation/billing";

export type PlanId = (typeof PLANS)[number];

export type PricingPlan = {
  /** What the owner pays for the whole period, in DH. */
  price: number;
  /** How many months one payment covers (moves the paid-until date). */
  months: number;
  /** Optional "before" price for the whole period, shown crossed out. */
  fullPrice?: number;
};

const plans: Record<PlanId, PricingPlan> = {
  monthly: { price: 150, months: 1 },
  yearly: { price: 900, months: 12, fullPrice: 1800 },
};

export const pricing = {
  /**
   * Days of free trial, shown on the home page, the sign-up page and the
   * onboarding. The real trial length is set by the database (7 days for a
   * new business, see supabase/migrations): change both together.
   */
  trialDays: 7,
  /** The offer selected when the owner has not chosen one. */
  defaultPlan: "monthly" as PlanId,
  /** The offers, in the order they are shown. */
  order: ["monthly", "yearly"] as const satisfies readonly PlanId[],
  plans,
};

/** The price per month, rounded to the dirham: yearly 900 DH → 75 DH. */
export function pricePerMonth(plan: PricingPlan): number {
  return Math.round(plan.price / plan.months);
}

/** The promo in percent (1800 → 900 DH gives 50), or null without a crossed-out price. */
export function discountPercent(plan: PricingPlan): number | null {
  if (!plan.fullPrice || plan.fullPrice <= plan.price) return null;
  return Math.round((1 - plan.price / plan.fullPrice) * 100);
}

/** "yearly" → "yearly"; anything else (a typo, an old link) → the default offer. */
export function toPlanId(value: unknown): PlanId {
  return typeof value === "string" && Object.hasOwn(plans, value) ? (value as PlanId) : pricing.defaultPlan;
}
